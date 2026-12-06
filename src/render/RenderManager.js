import { RENDER_ERROR_CODES, RenderError } from '../errors/RenderError.js';
import { RenderDiagnostics } from './RenderDiagnostics.js';
import { buildDrawCommand, compareRenderables, isDrawable } from './RenderMath.js';
import { snapshotRenderable } from './Renderable.js';
import {
  candidateRenderableId,
  renderError,
  renderableHandleToken,
  validateDefinition,
  validatePatch
} from './RenderValidation.js';
import { RenderManagerState, RenderableType } from './config.js';

function isManagerDisposedError(error) {
  return error instanceof RenderError && error.code === RENDER_ERROR_CODES.MANAGER_DISPOSED;
}

export class RenderManager {
  constructor() {
    this._state = RenderManagerState.DETACHED;
    this._registry = new Map();
    this._nameIndex = new Map();
    this._retired = new Map();
    this._nextId = 0;
    this._registrationOrder = 0;
    this._operationSequence = 0;
    this._lastOperation = null;
    this._lastFailure = null;
    this._diagnosticsCache = null;
    this._drawnLastFrame = 0;
    this._skippedLastFrame = 0;
    this._cameraManager = null;
    this._assetManager = null;
  }

  get state() {
    return this._state;
  }

  get renderableIds() {
    return Object.freeze([...this._registry.keys()]);
  }

  get diagnostics() {
    if (this._diagnosticsCache === null) {
      this._diagnosticsCache = RenderDiagnostics.fromManager(this);
    }
    return this._diagnosticsCache;
  }

  attach() {
    try {
      this._assertNotDisposed('attach');
      if (this._state === RenderManagerState.ACTIVE || this._state === RenderManagerState.SUSPENDED) return this;
      if (this._state !== RenderManagerState.DETACHED) {
        throw this._invalidTransition('attach', RenderManagerState.ACTIVE);
      }
      this._state = RenderManagerState.ACTIVE;
    } catch (error) {
      this._reject('attach', error);
    }
    this._recordOperation('attach');
    return this;
  }

  suspend() {
    try {
      this._assertNotDisposed('suspend');
      if (this._state === RenderManagerState.SUSPENDED) return this;
      if (this._state !== RenderManagerState.ACTIVE) {
        throw this._invalidTransition('suspend', RenderManagerState.SUSPENDED);
      }
      this._state = RenderManagerState.SUSPENDED;
    } catch (error) {
      this._reject('suspend', error);
    }
    this._recordOperation('suspend');
    return this;
  }

  resume() {
    try {
      this._assertNotDisposed('resume');
      if (this._state === RenderManagerState.ACTIVE) return this;
      if (this._state !== RenderManagerState.SUSPENDED) {
        throw this._invalidTransition('resume', RenderManagerState.ACTIVE);
      }
      this._state = RenderManagerState.ACTIVE;
    } catch (error) {
      this._reject('resume', error);
    }
    this._recordOperation('resume');
    return this;
  }

  dispose() {
    if (this._state === RenderManagerState.DISPOSED) return this;
    try {
      for (const [id, record] of this._registry.entries()) {
        this._retired.set(id, { id, name: record.name, reason: RENDER_ERROR_CODES.RENDERABLE_DESTROYED });
      }
      this._registry.clear();
      this._nameIndex.clear();
      this._state = RenderManagerState.DISPOSED;
    } catch (error) {
      this._reject('dispose', error);
    }
    this._recordOperation('dispose');
    return this;
  }

  setCameraManager(manager) {
    this._cameraManager = manager ?? null;
  }

  setAssetManager(manager) {
    this._assetManager = manager ?? null;
  }

  register(definition) {
    let targetId = null;
    let snapshot = null;
    try {
      this._assertNotDisposed('register');
      const normalized = validateDefinition(definition, 'register');
      if (normalized.name !== null && this._nameIndex.has(normalized.name)) {
        throw renderError(
          RENDER_ERROR_CODES.DUPLICATE_RENDERABLE_NAME,
          `Renderable name '${normalized.name}' is already registered`,
          'register',
          'name',
          { name: normalized.name }
        );
      }
      this._nextId += 1;
      this._registrationOrder += 1;
      targetId = this._nextId;
      const record = {
        ...normalized,
        id: targetId,
        order: this._registrationOrder,
        released: false
      };
      this._registry.set(targetId, record);
      if (record.name !== null) this._nameIndex.set(record.name, targetId);
      snapshot = snapshotRenderable(record, this);
    } catch (error) {
      this._reject('register', error, { targetId });
    }
    this._recordOperation('register', { targetId });
    return snapshot;
  }

  getState(target) {
    let targetId = candidateRenderableId(target);
    try {
      const record = this._resolveTarget(target, 'getState');
      targetId = record.id;
      return snapshotRenderable(record, this);
    } catch (error) {
      this._reject('getState', error, { targetId });
    }
  }

  update(target, patch) {
    let targetId = candidateRenderableId(target);
    let snapshot = null;
    try {
      this._assertNotDisposed('update');
      const record = this._resolveTarget(target, 'update');
      targetId = record.id;
      const normalizedPatch = validatePatch(patch, record.type, 'update');
      // shape constraint after patch: at least one of fill/stroke non-null
      if (record.type === RenderableType.RECTANGLE || record.type === RenderableType.CIRCLE) {
        const nextFill = Object.prototype.hasOwnProperty.call(normalizedPatch, 'fill') ? normalizedPatch.fill : record.fill;
        const nextStroke = Object.prototype.hasOwnProperty.call(normalizedPatch, 'stroke') ? normalizedPatch.stroke : record.stroke;
        if (nextFill === null && nextStroke === null) {
          throw renderError(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'At least one of fill or stroke must be non-null', 'update', 'fill');
        }
      }
      for (const [key, value] of Object.entries(normalizedPatch)) {
        record[key] = value;
      }
      snapshot = snapshotRenderable(record, this);
    } catch (error) {
      this._reject('update', error, { targetId });
    }
    this._recordOperation('update', { targetId });
    return snapshot;
  }

  release(target) {
    let targetId = candidateRenderableId(target);
    try {
      this._assertNotDisposed('release');
      const record = this._resolveTarget(target, 'release');
      targetId = record.id;
      this._registry.delete(record.id);
      if (record.name !== null) this._nameIndex.delete(record.name);
      this._retired.set(record.id, { id: record.id, name: record.name, reason: RENDER_ERROR_CODES.RENDERABLE_RELEASED });
    } catch (error) {
      this._reject('release', error, { targetId });
    }
    this._recordOperation('release', { targetId });
    return null;
  }

  renderFrame(renderer) {
    if (this._state !== RenderManagerState.ACTIVE) return this;
    const records = [...this._registry.values()]
      .filter(isDrawable)
      .sort(compareRenderables);
    const cameraState = this._resolveCameraState();
    let drawn = 0;
    let skipped = 0;
    try {
      for (const record of records) {
        let command = buildDrawCommand(record, cameraState);
        if (record.type === RenderableType.IMAGE || record.type === RenderableType.SPRITE) {
          const resolved = this._resolveImageSource(record.source);
          if (!resolved) {
            skipped += 1;
            continue;
          }
          command = Object.freeze({ ...command, source: resolved });
        }
        this._drawCommand(renderer, command);
        drawn += 1;
      }
    } catch (error) {
      const wrapped = error instanceof RenderError ? error : renderError(RENDER_ERROR_CODES.BACKEND_FAILURE, error?.message ?? 'Backend failure', 'render', null, { original: error?.name });
      this._reject('render', wrapped);
      throw wrapped;
    }
    this._drawnLastFrame = drawn;
    this._skippedLastFrame = skipped;
    this._invalidateDiagnostics();
    this._recordOperation('render', { outcome: 'success' });
    return this;
  }

  _drawCommand(renderer, command) {
    switch (command.kind) {
      case 'rectangle': renderer.drawRectangle?.(command); break;
      case 'circle': renderer.drawCircle?.(command); break;
      case 'image': renderer.drawImage?.(command); break;
      case 'text': renderer.drawText?.(command); break;
      case 'sprite': renderer.drawSprite?.(command); break;
      default: throw renderError(RENDER_ERROR_CODES.BACKEND_FAILURE, `Unknown command kind ${String(command.kind)}`, 'render');
    }
  }

  _resolveCameraState() {
    const manager = this._cameraManager;
    if (!manager) return null;
    if (typeof manager.getActiveCameraState === 'function') {
      const state = manager.getActiveCameraState();
      return state ? { position: state.position, rotation: state.rotation, zoom: state.zoom, viewport: state.viewport } : null;
    }
    if (typeof manager.getActive === 'function' && typeof manager.getState === 'function') {
      try {
        const active = manager.getActive();
        if (!active) return null;
        const s = manager.getState(active);
        return s ? { position: s.position, rotation: s.rotation, zoom: s.zoom, viewport: s.viewport } : null;
      } catch {
        return null;
      }
    }
    return null;
  }

  _resolveImageSource(source) {
    const manager = this._assetManager;
    if (!manager) return null;
    if (typeof manager.resolveDrawableSource === 'function') {
      try { return manager.resolveDrawableSource(source) ?? null; } catch { return null; }
    }
    let state = null;
    try {
      if (source && typeof source === 'object') {
        if (typeof manager.isAssetDrawable === 'function' && !manager.isAssetDrawable(source)) return null;
        if (typeof manager.hasAsset === 'function' && !manager.hasAsset(source)) return null;
        if (typeof manager.getState === 'function') state = manager.getState(source);
      } else if (Number.isInteger(source) && source > 0) {
        if (typeof manager.getState === 'function') state = manager.getState(source);
      } else if (typeof source === 'string') {
        if (typeof manager.getState === 'function') state = manager.getState(source.trim());
      }
    } catch {
      return null;
    }
    if (!state || state.state !== 'LOADED') return null;
    return state.handle ?? state.asset ?? state.source ?? state.resource ?? null;
  }

  _resolveTarget(target, phase) {
    const token = renderableHandleToken(target);
    if (token !== null) {
      if (token.manager !== this) {
        throw renderError(
          RENDER_ERROR_CODES.FOREIGN_RENDERABLE,
          `Renderable ${token.id} belongs to another manager`,
          phase,
          'target',
          { id: token.id, valueKind: 'object' }
        );
      }
      return this._resolveTarget(token.id, phase);
    }
    if (Number.isInteger(target) && target > 0) {
      const record = this._registry.get(target);
      if (record) return record;
      const retired = this._retired.get(target);
      if (retired) {
        throw renderError(retired.reason, `Renderable ${target} is no longer available`, phase, 'target', { target, id: target });
      }
      throw renderError(RENDER_ERROR_CODES.UNKNOWN_RENDERABLE, `Unknown renderable ${target}`, phase, 'target', { target });
    }
    if (typeof target === 'string' && target.trim().length > 0) {
      const name = target.trim();
      const id = this._nameIndex.get(name);
      if (id !== undefined) return this._registry.get(id);
      // released name is available for reuse, but retired-by-name target not tracked separately except by id; treat as unknown
      throw renderError(RENDER_ERROR_CODES.UNKNOWN_RENDERABLE, `Unknown renderable '${name}'`, phase, 'target', { target: name });
    }
    throw renderError(RENDER_ERROR_CODES.INVALID_TARGET, 'Target must be a manager-owned handle, positive integer id, or live name', phase, 'target', { valueKind: typeof target });
  }

  _invalidTransition(operation, expected) {
    return renderError(
      RENDER_ERROR_CODES.INVALID_STATE,
      `Cannot ${operation} render manager from ${this._state}`,
      'lifecycle',
      'state',
      { from: this._state, expected }
    );
  }

  _assertNotDisposed(phase) {
    if (this._state === RenderManagerState.DISPOSED) {
      throw renderError(RENDER_ERROR_CODES.MANAGER_DISPOSED, 'Render manager is disposed', phase, 'state', { state: this._state });
    }
  }

  _reject(operation, error, { targetId = null } = {}) {
    const wrapped = error instanceof RenderError
      ? error
      : renderError(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, error?.message ?? String(error), operation, null);
    if (!isManagerDisposedError(wrapped)) {
      this._lastFailure = RenderDiagnostics.failure({
        code: wrapped.code,
        message: wrapped.message,
        phase: wrapped.phase,
        field: wrapped.field ?? null,
        targetId
      });
    }
    this._recordOperation(operation, { targetId, outcome: 'rejection', code: wrapped.code, phase: wrapped.phase, field: wrapped.field ?? null });
    throw wrapped;
  }

  _recordOperation(operation, { targetId = null, outcome = 'success', code = null, phase = null, field = null } = {}) {
    this._operationSequence += 1;
    this._lastOperation = RenderDiagnostics.operation({
      sequence: this._operationSequence,
      operation,
      targetId,
      outcome,
      code,
      phase,
      field
    });
    this._invalidateDiagnostics();
  }

  _invalidateDiagnostics() {
    this._diagnosticsCache = null;
  }
}
