import { PHYSICS_ERROR_CODES, PhysicsError } from '../errors/PhysicsError.js';
import { Collider } from './Collider.js';
import { ColliderState, PhysicsManagerState } from './config.js';
import { PhysicsDiagnostics } from './PhysicsDiagnostics.js';
import { computeCurrentPairs, diffPairs, resolvePairResponse } from './PhysicsMath.js';
import {
  candidateColliderId,
  colliderSnapshot,
  resolveTarget,
  validateBodyProperties,
  validateEnabled,
  validateName,
  validateOptions,
  validateOwner,
  validateShape,
  validateStep
} from './PhysicsValidation.js';

function emptyObservation(step) {
  return PhysicsDiagnostics.observation({
    step,
    currentPairs: [],
    enteredPairs: [],
    exitedPairs: [],
    currentCount: 0,
    enteredCount: 0,
    exitedCount: 0
  });
}

/** Registry, validation authority, lifecycle owner, step driver and diagnostics publisher. */
export class PhysicsManager {
  constructor() {
    this._state = PhysicsManagerState.DETACHED;
    this._registry = new Map();
    this._nameIndex = new Map();
    this._retired = new Map();
    this._nextId = 0;
    this._stepCount = 0;
    this._operationSequence = 0;
    this._lastOperation = null;
    this._lastFailure = null;
    this._diagnosticsCache = null;
    this._observationCache = null;
    this._lastTransitionStep = 0;
    this._lastEnteredPairs = Object.freeze([]);
    this._lastExitedPairs = Object.freeze([]);
  }

  get state() {
    return this._state;
  }

  get colliderIds() {
    return Object.freeze([...this._registry.keys()]);
  }

  get diagnostics() {
    if (this._diagnosticsCache === null) {
      this._diagnosticsCache = PhysicsDiagnostics.fromManager(this);
    }
    return this._diagnosticsCache;
  }

  register(name, owner, shape, options = {}) {
    let colliderId = null;
    let handle = null;
    try {
      this._assertNotDisposed('register');
      const normalizedName = validateName(name, 'register');
      const validOwner = validateOwner(owner, 'register');
      const normalizedShape = validateShape(shape, 'register');
      const normalizedOptions = validateOptions(options, 'register');
      if (this._nameIndex.has(normalizedName)) {
        throw this._error(`Collider '${normalizedName}' is already registered`, {
          code: PHYSICS_ERROR_CODES.DUPLICATE_COLLIDER,
          phase: 'register',
          field: 'name',
          details: { name: normalizedName }
        });
      }

      this._nextId += 1;
      colliderId = this._nextId;
      const record = {
        id: colliderId,
        name: normalizedName,
        owner: validOwner,
        shape: normalizedShape,
        x: normalizedOptions.x,
        y: normalizedOptions.y,
        velocityX: normalizedOptions.velocityX,
        velocityY: normalizedOptions.velocityY,
        bodyType: normalizedOptions.bodyType,
        mass: normalizedOptions.mass,
        restitution: normalizedOptions.restitution,
        state: normalizedOptions.enabled ? ColliderState.ENABLED : ColliderState.DISABLED,
        released: false,
        handle: null
      };
      record.handle = new Collider(colliderId, normalizedName, this, record);
      this._registry.set(colliderId, record);
      this._nameIndex.set(normalizedName, colliderId);
      this._invalidateObservation();
      handle = record.handle;
    } catch (error) {
      this._reject('register', error, { colliderId });
    }
    this._recordOperation('register', { colliderId });
    return handle;
  }

  hasCollider(target) {
    try {
      const record = resolveTarget(target, this, 'hasCollider');
      return (
        this._registry.get(record.id) === record &&
        this._nameIndex.get(record.name) === record.id &&
        record.released === false
      );
    } catch {
      return false;
    }
  }

  getState(target) {
    let colliderId = candidateColliderId(target);
    try {
      const record = resolveTarget(target, this, 'getState');
      colliderId = record.id;
      return colliderSnapshot(record);
    } catch (error) {
      this._reject('getState', error, { colliderId });
    }
  }

  setPose(target, x, y) {
    let colliderId = candidateColliderId(target);
    try {
      this._assertNotDisposed('setPose');
      const record = resolveTarget(target, this, 'setPose');
      colliderId = record.id;
      record.x = this._validateFiniteValue(x, 'x', 'setPose');
      record.y = this._validateFiniteValue(y, 'y', 'setPose');
      this._invalidateObservation();
    } catch (error) {
      this._reject('setPose', error, { colliderId });
    }
    this._recordOperation('setPose', { colliderId });
    return this;
  }

  setVelocity(target, velocityX, velocityY) {
    let colliderId = candidateColliderId(target);
    try {
      this._assertNotDisposed('setVelocity');
      const record = resolveTarget(target, this, 'setVelocity');
      colliderId = record.id;
      record.velocityX = this._validateFiniteValue(velocityX, 'velocityX', 'setVelocity');
      record.velocityY = this._validateFiniteValue(velocityY, 'velocityY', 'setVelocity');
      // velocity change does not affect current pose observation, but affects future steps;
      // invalidate not required by spec except observable geometry changes? currentPairs depend on pose/shape/enabled.
      // velocity is not geometry; keep cache.
    } catch (error) {
      this._reject('setVelocity', error, { colliderId });
    }
    this._recordOperation('setVelocity', { colliderId });
    return this;
  }

  setShape(target, shape) {
    let colliderId = candidateColliderId(target);
    try {
      this._assertNotDisposed('setShape');
      const record = resolveTarget(target, this, 'setShape');
      colliderId = record.id;
      record.shape = validateShape(shape, 'setShape');
      this._invalidateObservation();
    } catch (error) {
      this._reject('setShape', error, { colliderId });
    }
    this._recordOperation('setShape', { colliderId });
    return this;
  }

  setEnabled(target, enabled) {
    let colliderId = candidateColliderId(target);
    try {
      this._assertNotDisposed('setEnabled');
      const record = resolveTarget(target, this, 'setEnabled');
      colliderId = record.id;
      record.state = validateEnabled(enabled, 'setEnabled')
        ? ColliderState.ENABLED
        : ColliderState.DISABLED;
      this._invalidateObservation();
    } catch (error) {
      this._reject('setEnabled', error, { colliderId });
    }
    this._recordOperation('setEnabled', { colliderId });
    return this;
  }

  setBody(target, properties) {
    let colliderId = candidateColliderId(target);
    try {
      this._assertNotDisposed('setBody');
      const record = resolveTarget(target, this, 'setBody');
      colliderId = record.id;
      const normalized = validateBodyProperties(properties, 'setBody');
      if (normalized.bodyType !== undefined) record.bodyType = normalized.bodyType;
      if (normalized.mass !== undefined) record.mass = normalized.mass;
      if (normalized.restitution !== undefined) record.restitution = normalized.restitution;
      this._invalidateObservation();
    } catch (error) {
      this._reject('setBody', error, { colliderId });
    }
    this._recordOperation('setBody', { colliderId });
    return this;
  }

  step(delta) {
    let colliderId = null;
    try {
      this._assertNotDisposed('step');
      const validDelta = validateStep(delta, 'step');
      const beforePairs = this._currentEnabledPairs();
      const originals = new Map();
      const restoreOriginals = () => {
        for (const [id, orig] of originals) {
          const rec = this._registry.get(id);
          if (rec) Object.assign(rec, orig);
        }
      };
      const assertFiniteRecord = (record, field = 'response') => {
        for (const key of ['x', 'y', 'velocityX', 'velocityY']) {
          const value = record[key];
          if (typeof value !== 'number' || !Number.isFinite(value)) {
            restoreOriginals();
            throw this._error('Collision response produced a non-finite value', {
              code: PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE,
              phase: 'step',
              field,
              details: { colliderId: record.id, property: key }
            });
          }
        }
      };

      for (const record of this._registry.values()) {
        originals.set(record.id, { x: record.x, y: record.y, velocityX: record.velocityX, velocityY: record.velocityY });
        if (record.state === ColliderState.ENABLED && record.bodyType !== 'STATIC') {
          record.x += record.velocityX * validDelta;
          record.y += record.velocityY * validDelta;
        }
        assertFiniteRecord(record);
      }

      const enabled = [...this._registry.values()].filter((r) => r.state === ColliderState.ENABLED && r.released === false);
      enabled.sort((a, b) => a.id - b.id);
      for (let i = 0; i < enabled.length; i += 1) {
        for (let j = i + 1; j < enabled.length; j += 1) {
          const a = enabled[i];
          const b = enabled[j];
          if (a.bodyType !== 'DYNAMIC' && b.bodyType !== 'DYNAMIC') continue;
          if (!computeCurrentPairs([a, b]).length) continue;
          const result = resolvePairResponse(a, b);
          if (result.nonFinite) {
            restoreOriginals();
            throw this._error('Collision response produced a non-finite value', {
              code: PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE,
              phase: 'step',
              field: 'response',
              details: { firstId: a.id, secondId: b.id }
            });
          }
          assertFiniteRecord(a);
          assertFiniteRecord(b);
        }
      }

      this._stepCount += 1;
      const afterPairs = this._currentEnabledPairs();
      const diff = diffPairs(beforePairs, afterPairs);
      this._lastTransitionStep = this._stepCount;
      this._lastEnteredPairs = diff.enteredPairs;
      this._lastExitedPairs = diff.exitedPairs;
      this._observationCache = PhysicsDiagnostics.observation({
        step: this._stepCount,
        currentPairs: afterPairs,
        enteredPairs: this._lastEnteredPairs,
        exitedPairs: this._lastExitedPairs
      });
    } catch (error) {
      this._reject('step', error, { colliderId: null });
    }
    this._recordOperation('step', { colliderId: null });
    return this;
  }

  collisions() {
    return this._observation();
  }

  release(target) {
    let colliderId = candidateColliderId(target);
    try {
      this._assertNotDisposed('release');
      const record = resolveTarget(target, this, 'release');
      colliderId = record.id;
      this._registry.delete(colliderId);
      this._nameIndex.delete(record.name);
      this._retired.set(colliderId, { released: true, destroyed: false });
      record.released = true;
      record.x = 0;
      record.y = 0;
      record.velocityX = 0;
      record.velocityY = 0;
      record.state = ColliderState.DISABLED;
      this._invalidateObservation();
    } catch (error) {
      this._reject('release', error, { colliderId });
    }
    this._recordOperation('release', { colliderId });
    return this;
  }

  attach() {
    return this._transition('attach', PhysicsManagerState.ACTIVE, [PhysicsManagerState.DETACHED]);
  }

  suspend() {
    return this._transition('suspend', PhysicsManagerState.SUSPENDED, [PhysicsManagerState.ACTIVE]);
  }

  resume() {
    return this._transition('resume', PhysicsManagerState.ACTIVE, [PhysicsManagerState.SUSPENDED]);
  }

  dispose() {
    if (this._state === PhysicsManagerState.DISPOSED) {
      return this;
    }
    try {
      for (const [colliderId, record] of this._registry) {
        this._retired.set(colliderId, { released: true, destroyed: true });
        record.released = true;
        record.x = 0;
        record.y = 0;
        record.velocityX = 0;
        record.velocityY = 0;
        record.state = ColliderState.DISABLED;
      }
      this._registry.clear();
      this._nameIndex.clear();
      this._state = PhysicsManagerState.DISPOSED;
      this._invalidateObservation();
    } catch (error) {
      this._reject('dispose', error);
    }
    this._recordOperation('dispose');
    return this;
  }

  _currentEnabledPairs() {
    const enabled = [...this._registry.values()].filter(
      (record) => record.state === ColliderState.ENABLED && record.released === false
    );
    return computeCurrentPairs(enabled);
  }

  _observation() {
    if (this._observationCache === null) {
      const currentPairs = this._state === PhysicsManagerState.DISPOSED
        ? Object.freeze([])
        : this._currentEnabledPairs();
      const enteredPairs = this._filterTransitionPairs(this._lastEnteredPairs);
      const exitedPairs = this._filterTransitionPairs(this._lastExitedPairs);
      this._observationCache = PhysicsDiagnostics.observation({
        step: this._stepCount,
        currentPairs,
        enteredPairs,
        exitedPairs
      });
    }
    return this._observationCache;
  }

  _filterTransitionPairs(pairs) {
    if (this._state === PhysicsManagerState.DISPOSED) {
      return Object.freeze([]);
    }
    const filtered = [];
    for (const pair of pairs) {
      const a = this._registry.get(pair.firstId);
      const b = this._registry.get(pair.secondId);
      if (
        a &&
        b &&
        a.state === ColliderState.ENABLED &&
        b.state === ColliderState.ENABLED &&
        a.released === false &&
        b.released === false
      ) {
        filtered.push(pair);
      }
    }
    return Object.freeze(filtered);
  }

  _transition(operation, to, allowedFrom) {
    let changed = false;
    try {
      this._assertNotDisposed(operation);
      if (this._state === to) {
        return this;
      }
      if (!allowedFrom.includes(this._state)) {
        throw this._invalidTransition(operation, to);
      }
      this._state = to;
      changed = true;
      this._invalidateObservation();
    } catch (error) {
      this._reject(operation, error);
    }
    if (changed) {
      this._recordOperation(operation);
    }
    return this;
  }

  _validateFiniteValue(value, field, phase) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw this._error(`Collider ${field} must be a finite number`, {
        code: PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE,
        phase,
        field,
        details: { valueKind: typeof value }
      });
    }
    return value;
  }

  _error(message, options) {
    return new PhysicsError(options.code, message, options);
  }

  _invalidTransition(operation, to) {
    return this._error(`Cannot ${operation} from ${this._state} to ${to}`, {
      code: PHYSICS_ERROR_CODES.INVALID_TRANSITION,
      phase: operation,
      field: 'state',
      details: { from: this._state, to, operation }
    });
  }

  _assertNotDisposed(operation) {
    if (this._state === PhysicsManagerState.DISPOSED) {
      throw this._error(`Cannot ${operation} a disposed physics manager`, {
        code: PHYSICS_ERROR_CODES.MANAGER_DISPOSED,
        phase: operation,
        field: 'state',
        details: { state: PhysicsManagerState.DISPOSED }
      });
    }
  }

  _recordOperation(operation, context = {}) {
    this._operationSequence += 1;
    this._lastOperation = PhysicsDiagnostics.operation({
      sequence: this._operationSequence,
      operation,
      colliderId: context.colliderId ?? null,
      outcome: context.outcome ?? 'success',
      code: context.code ?? null,
      phase: context.phase ?? null,
      field: context.field ?? null
    });
    this._invalidateDiagnostics();
    return this._lastOperation;
  }

  _reject(operation, error, context = {}) {
    const colliderId = context.colliderId ?? error.details?.colliderId ?? null;
    const phase = error.phase ?? operation;
    this._lastFailure = PhysicsDiagnostics.failure({
      code: error.code,
      message: error.message,
      phase,
      field: error.field ?? null,
      colliderId
    });
    this._recordOperation(operation, {
      colliderId,
      outcome: 'rejected',
      code: error.code,
      phase,
      field: error.field ?? null
    });
    this._invalidateDiagnostics(); // rejection invalidates diagnostics, not observation cache
    throw error;
  }

  _invalidateDiagnostics() {
    this._diagnosticsCache = null;
  }

  _invalidateObservation() {
    this._observationCache = null;
  }
}
