import { InputError, INPUT_ERROR_CODES } from '../errors/InputError.js';
import { BindingSet, normalizeBindingData } from './BindingSet.js';
import { controlKind, EVENT_SOURCE_CAPABILITY, SNAPSHOT_FIELDS } from './config.js';
import { InputEventQueue } from './InputEventQueue.js';
import { createSnapshot } from './InputSnapshot.js';
import { KeyboardSource } from './KeyboardSource.js';
import { PointerSource } from './PointerSource.js';
import { TouchSource } from './TouchSource.js';

export const InputState = Object.freeze({
  DETACHED: 'DETACHED',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  DISPOSED: 'DISPOSED'
});

function defaultSurface() {
  return {
    logicalWidth: 800,
    logicalHeight: 600,
    bounds: { left: 0, top: 0, width: 800, height: 600 }
  };
}

/** Public input surface: owns bindings, sources, per-cycle edges and lifecycle state. */
export class InputController {
  constructor(options = {}) {
    this._source = options.source ?? null;
    this._surface = options.surface ?? defaultSurface();

    const result = normalizeBindingData(options.bindings);
    if (!result.ok) {
      throw this._validationError(result.diagnostics);
    }
    this._bindingSet = new BindingSet(result.value);

    this._queue = new InputEventQueue();
    this._keyboard = new KeyboardSource();
    this._pointer = new PointerSource(this._surface);
    this._touch = new TouchSource(this._surface);
    this._indexBindings();

    this._state = InputState.DETACHED;
    this._cycleNumber = 0;
    this._snapshot = createSnapshot({
      state: this._state,
      cycleNumber: 0,
      actions: this._actionStates(new Set(), new Set()),
      pointer: this._pointer.position,
      touches: this._touch.snapshotContacts()
    });
    this._publishDiagnostics(result.diagnostics);
    this._listener = (event) => this._queue.push(event);
  }

  get state() {
    return this._state;
  }

  get snapshot() {
    return this._snapshot;
  }

  get diagnostics() {
    return this._diagnostics;
  }

  setBindings(data) {
    this._assertNotDisposed('setBindings');
    const result = normalizeBindingData(data);
    if (result.ok) {
      this._bindingSet = new BindingSet(result.value);
      this._indexBindings();
    }
    this._publishDiagnostics(result.diagnostics);
    if (!result.ok) {
      throw this._validationError(result.diagnostics);
    }
    return this;
  }

  exportBindings() {
    this._assertNotDisposed('exportBindings');
    return this._bindingSet.exportPlain();
  }

  importBindings(data) {
    return this.setBindings(data);
  }

  attach() {
    this._assertNotDisposed('attach');
    if (this._state !== InputState.DETACHED) {
      throw new InputError(
        INPUT_ERROR_CODES.INVALID_TRANSITION,
        `Cannot attach from ${this._state}`,
        { phase: 'attach' }
      );
    }
    const capabilities = new Set(this._source?.capabilities ?? []);
    const required = [EVENT_SOURCE_CAPABILITY];
    for (const controls of Object.values(this._bindingSet.actions)) {
      for (const control of controls) {
        const kind = controlKind(control);
        if (kind && !required.includes(kind)) {
          required.push(kind);
        }
      }
    }
    for (const capability of required) {
      if (!capabilities.has(capability)) {
        throw new InputError(
          INPUT_ERROR_CODES.CAPABILITY_UNAVAILABLE,
          `Missing input capability: ${capability}`,
          { phase: 'attach', field: capability }
        );
      }
    }
    this._source.addEventListener(this._listener);
    this._state = InputState.ACTIVE;
    return this;
  }

  suspend() {
    this._assertNotDisposed('suspend');
    if (this._state !== InputState.ACTIVE) {
      throw new InputError(
        INPUT_ERROR_CODES.INVALID_TRANSITION,
        `Cannot suspend from ${this._state}`,
        { phase: 'lifecycle' }
      );
    }
    this._source?.removeEventListener(this._listener);
    this._clearInputState();
    this._state = InputState.SUSPENDED;
    return this;
  }

  resume() {
    this._assertNotDisposed('resume');
    if (this._state !== InputState.SUSPENDED) {
      throw new InputError(
        INPUT_ERROR_CODES.INVALID_TRANSITION,
        `Cannot resume from ${this._state}`,
        { phase: 'lifecycle' }
      );
    }
    this._source?.addEventListener(this._listener);
    this._state = InputState.ACTIVE;
    return this;
  }

  dispose() {
    this._assertNotDisposed('dispose');
    this._source?.removeEventListener(this._listener);
    this._clearInputState();
    this._state = InputState.DISPOSED;
    return this;
  }

  beginCycle() {
    this._assertNotDisposed('beginCycle');
    const events = this._queue.drain();
    const { press, release } = this._queue.deriveEdges(events, this._heldControls());
    for (const event of events) {
      this._dispatch(event);
    }
    this._cycleNumber += 1;
    this._snapshot = createSnapshot({
      state: this._state,
      cycleNumber: this._cycleNumber,
      actions: this._actionStates(press, release),
      pointer: this._pointer.position,
      touches: this._touch.snapshotContacts()
    });
    return this._snapshot;
  }

  _dispatch(event) {
    this._keyboard.handle(event);
    this._pointer.handle(event);
    this._touch.handle(event);
  }

  _indexBindings() {
    this._actionEntries = Object.entries(this._bindingSet.actions);
    this._controlSources = new Map();
    for (const [, controls] of this._actionEntries) {
      for (const control of controls) {
        const kind = controlKind(control);
        const source =
          kind === 'keyboard' ? this._keyboard : kind === 'pointer' ? this._pointer : this._touch;
        this._controlSources.set(control, source);
      }
    }
  }

  _actionStates(pressControls, releaseControls) {
    const states = {};
    for (const [name, controls] of this._actionEntries) {
      let active = false;
      let pressed = false;
      let released = false;
      for (const control of controls) {
        if (!active && this._isHeld(control)) {
          active = true;
        }
        if (!pressed && pressControls.has(control)) {
          pressed = true;
        }
        if (!released && releaseControls.has(control)) {
          released = true;
        }
      }
      states[name] = { active, pressed, released };
    }
    return states;
  }

  _isHeld(control) {
    return this._controlSources.get(control)?.isHeld(control) ?? false;
  }

  _heldControls() {
    return new Set([
      ...this._keyboard.heldIdentities,
      ...this._pointer.heldIdentities,
      ...this._touch.heldIdentities
    ]);
  }

  _publishDiagnostics(validationDiagnostics = []) {
    const entries = validationDiagnostics.map((entry) => ({ ...entry }));
    for (const [name, controls] of Object.entries(this._bindingSet.actions)) {
      entries.push({
        code: 'BINDING',
        message: `Active binding: ${name}`,
        field: name
      });
      for (const control of controls) {
        entries.push({
          code: 'CONTROL',
          message: `${name} bound to ${control}`,
          field: control
        });
      }
    }
    entries.push({
      code: 'SNAPSHOT_FIELDS',
      message: `Snapshot fields: ${SNAPSHOT_FIELDS.join(', ')}`,
      field: 'snapshot'
    });
    this._diagnostics = Object.freeze(entries);
  }

  _validationError(diagnostics) {
    const first = diagnostics[0];
    return new InputError(first.code, first.message, {
      phase: 'bindings',
      field: first.field,
      details: { diagnostics }
    });
  }

  _clearInputState() {
    this._queue.clear();
    this._keyboard.clear();
    this._pointer.clear();
    this._touch.clear();
  }

  _assertNotDisposed(operation) {
    if (this._state === InputState.DISPOSED) {
      throw new InputError(
        INPUT_ERROR_CODES.INPUT_DISPOSED,
        `Cannot ${operation} a disposed InputController`,
        { phase: operation }
      );
    }
  }
}
