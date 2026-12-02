import { TransformError, TRANSFORM_ERROR_CODES } from '../errors/TransformError.js';
import { Transform } from './Transform.js';
import { TransformManagerState, TransformState } from './config.js';
import { TransformDiagnostics } from './TransformDiagnostics.js';
import {
  compose,
  localSnapshot,
  validatePosition,
  validateRotation,
  validateScale
} from './TransformMath.js';

function identityOf(value) {
  if (typeof value === 'string') {
    const id = value.trim();
    return id.length > 0 ? id : null;
  }
  if (value !== null && typeof value === 'object') {
    return identityOf(value.id);
  }
  return null;
}

/** Registry, hierarchy owner, world resolver, lifecycle owner and diagnostics publisher. */
export class TransformManager {
  constructor(options = {}) {
    this._options = options;
    this._state = TransformManagerState.DETACHED;
    this._registry = new Map();
    this._destroyedIds = new Set();
    this._nextRegistration = 0;
    this._operationSequence = 0;
    this._lastOperation = null;
    this._lastFailure = null;
    this._diagnosticsCache = null;
    this._entityObserver = null;
  }

  get state() {
    return this._state;
  }

  get transformIds() {
    return Object.freeze([...this._registry.keys()]);
  }

  get diagnostics() {
    if (this._diagnosticsCache === null) {
      this._diagnosticsCache = TransformDiagnostics.fromManager(this);
    }
    return this._diagnosticsCache;
  }

  register(entity) {
    let entityId = null;
    try {
      this._guard('register');
      if (entity instanceof Transform) {
        throw this._error('Transforms cannot be registered as entities', {
          code: TRANSFORM_ERROR_CODES.INVALID_ENTITY,
          phase: 'register',
          field: 'target'
        });
      }
      entityId = identityOf(entity);
      if (entityId === null) {
        throw this._error('Registration requires an entity identity', {
          code: TRANSFORM_ERROR_CODES.INVALID_ENTITY,
          phase: 'register',
          field: 'target'
        });
      }
      if (this._registry.has(entityId) || this._destroyedIds.has(entityId)) {
        throw this._error(`Transform '${entityId}' is already registered`, {
          code: TRANSFORM_ERROR_CODES.DUPLICATE_TRANSFORM,
          phase: 'register',
          field: 'target',
          details: { entityId }
        });
      }

      this._nextRegistration += 1;
      const transform = new Transform(entityId, this, this._nextRegistration);
      this._registry.set(entityId, transform);
    } catch (error) {
      this._reject('register', error, { entityId });
    }
    this._recordOperation('register', { entityId });
    return this._registry.get(entityId);
  }

  getLocal(target) {
    let transform;
    try {
      this._guard('getLocal');
      transform = this._resolveTarget(target, 'target', 'getLocal');
    } catch (error) {
      this._reject('getLocal', error, { entityId: this._candidateId(target) });
    }
    return localSnapshot(transform._local);
  }

  setPosition(target, x, y) {
    let entityId = this._candidateId(target);
    try {
      this._guard('setPosition');
      validatePosition(x, y, 'setPosition', this._details(entityId));
      const transform = this._resolveTarget(target, 'target', 'setPosition');
      entityId = transform.id;
      transform._local.position.x = x;
      transform._local.position.y = y;
    } catch (error) {
      this._reject('setPosition', error, { entityId });
    }
    this._recordOperation('setPosition', { entityId });
    return this;
  }

  setRotation(target, radians) {
    let entityId = this._candidateId(target);
    try {
      this._guard('setRotation');
      validateRotation(radians, 'setRotation', this._details(entityId));
      const transform = this._resolveTarget(target, 'target', 'setRotation');
      entityId = transform.id;
      transform._local.rotation = radians;
    } catch (error) {
      this._reject('setRotation', error, { entityId });
    }
    this._recordOperation('setRotation', { entityId });
    return this;
  }

  setScale(target, value) {
    let entityId = this._candidateId(target);
    try {
      this._guard('setScale');
      validateScale(value, 'setScale', this._details(entityId));
      const transform = this._resolveTarget(target, 'target', 'setScale');
      entityId = transform.id;
      transform._local.scale = value;
    } catch (error) {
      this._reject('setScale', error, { entityId });
    }
    this._recordOperation('setScale', { entityId });
    return this;
  }

  setParent(target, parentTarget) {
    return this._setParent(target, parentTarget, 'setParent');
  }

  clearParent(target) {
    return this._setParent(target, null, 'clearParent');
  }

  getParent(target) {
    try {
      this._guard('getParent');
      const transform = this._resolveTarget(target, 'target', 'getParent');
      return transform._parentId === null
        ? null
        : (this._registry.get(transform._parentId) ?? null);
    } catch (error) {
      this._reject('getParent', error, { entityId: this._candidateId(target) });
    }
  }

  getChildren(target) {
    try {
      this._guard('getChildren');
      const transform = this._resolveTarget(target, 'target', 'getChildren');
      return Object.freeze(
        [...this._registry.values()]
          .filter((candidate) => candidate._parentId === transform.id)
          .sort((left, right) => left._registrationOrder - right._registrationOrder)
      );
    } catch (error) {
      this._reject('getChildren', error, { entityId: this._candidateId(target) });
    }
  }

  getWorld(target) {
    let entityId = this._candidateId(target);
    let world;
    try {
      this._guard('getWorld');
      const transform = this._resolveTarget(target, 'target', 'getWorld');
      entityId = transform.id;

      const chain = [];
      const seen = new Set();
      let cursor = transform;
      while (cursor !== null) {
        if (seen.has(cursor.id)) {
          break;
        }
        seen.add(cursor.id);
        chain.unshift(cursor);
        cursor = this._registry.get(cursor._parentId) ?? null;
      }

      world = localSnapshot(chain[0]._local);
      for (let index = 1; index < chain.length; index += 1) {
        world = compose(world, chain[index]._local);
      }
    } catch (error) {
      this._reject('getWorld', error, { entityId });
    }
    this._recordOperation('getWorld', { entityId });
    return world;
  }

  hasTransform(target) {
    try {
      const transform = this._resolveTarget(target, 'target', 'has');
      return (
        transform._owner === this &&
        transform._state === TransformState.LIVE &&
        this._registry.get(transform.id) === transform
      );
    } catch {
      return false;
    }
  }

  attach() {
    try {
      this._guard('lifecycle');
    } catch (error) {
      this._reject('lifecycle', error);
    }
    if (
      this._state === TransformManagerState.ACTIVE ||
      this._state === TransformManagerState.SUSPENDED
    ) {
      return this;
    }
    this._state = TransformManagerState.ACTIVE;
    this._recordOperation('lifecycle');
    return this;
  }

  suspend() {
    try {
      this._guard('lifecycle');
    } catch (error) {
      this._reject('lifecycle', error);
    }
    if (this._state === TransformManagerState.SUSPENDED) {
      return this;
    }
    if (this._state !== TransformManagerState.ACTIVE) {
      this._reject(
        'lifecycle',
        this._invalidTransition('suspend', TransformManagerState.SUSPENDED)
      );
    }
    this._state = TransformManagerState.SUSPENDED;
    this._recordOperation('lifecycle');
    return this;
  }

  resume() {
    try {
      this._guard('lifecycle');
    } catch (error) {
      this._reject('lifecycle', error);
    }
    if (this._state === TransformManagerState.ACTIVE) {
      return this;
    }
    if (this._state !== TransformManagerState.SUSPENDED) {
      this._reject('lifecycle', this._invalidTransition('resume', TransformManagerState.ACTIVE));
    }
    this._state = TransformManagerState.ACTIVE;
    this._recordOperation('lifecycle');
    return this;
  }

  dispose() {
    if (this._state === TransformManagerState.DISPOSED) {
      return this;
    }
    for (const transform of this._registry.values()) {
      transform._state = TransformState.DESTROYED;
      transform._parentId = null;
      this._destroyedIds.add(transform.id);
    }
    this._registry.clear();
    this._entityObserver = null;
    this._state = TransformManagerState.DISPOSED;
    this._recordOperation('dispose');
    return this;
  }

  onEntityDestroyed(entityId) {
    if (this._state === TransformManagerState.DISPOSED) {
      return this;
    }
    const id = identityOf(entityId);
    const transform = id === null ? undefined : this._registry.get(id);
    if (transform === undefined) {
      return this;
    }

    for (const candidate of this._registry.values()) {
      if (candidate._parentId === id) {
        candidate._parentId = null;
      }
    }
    transform._parentId = null;
    transform._state = TransformState.DESTROYED;
    this._registry.delete(id);
    this._destroyedIds.add(id);
    this._recordOperation('destroy', { entityId: id });
    return this;
  }

  onEntityManagerDisposed() {
    this._entityObserver = null;
    return this;
  }

  _setParent(target, parentTarget, operation) {
    let entityId = this._candidateId(target);
    let parentId = this._candidateId(parentTarget);
    try {
      this._guard(operation);
      if (parentTarget !== null) {
        this._assertTargetShape(parentTarget, 'parentId', operation);
      }
      const transform = this._resolveTarget(target, 'target', operation);
      entityId = transform.id;

      if (parentTarget === null) {
        parentId = null;
      } else {
        const parent = this._resolveTarget(parentTarget, 'parentId', operation);
        parentId = parent.id;
        if (this._createsCycle(entityId, parentId)) {
          throw this._error(`Parent '${parentId}' would create a cycle`, {
            code: TRANSFORM_ERROR_CODES.CYCLE_DETECTED,
            phase: operation,
            field: 'parentId',
            details: { entityId, parentId }
          });
        }
      }
      transform._parentId = parentId;
    } catch (error) {
      this._reject(operation, error, { entityId, parentId });
    }
    this._recordOperation(operation, { entityId, parentId });
    return this;
  }

  _createsCycle(entityId, parentId) {
    let cursorId = parentId;
    const seen = new Set();
    while (cursorId !== null && !seen.has(cursorId)) {
      if (cursorId === entityId) {
        return true;
      }
      seen.add(cursorId);
      cursorId = this._registry.get(cursorId)?._parentId ?? null;
    }
    return false;
  }

  _assertTargetShape(target, field, operation) {
    if (!(target instanceof Transform) && identityOf(target) === null) {
      throw this._error(`Invalid ${field} target`, {
        code: TRANSFORM_ERROR_CODES.INVALID_ENTITY,
        phase: operation,
        field
      });
    }
  }

  _resolveTarget(target, field, operation) {
    if (target instanceof Transform) {
      if (target._owner !== this) {
        throw this._error(`Transform '${target.id}' belongs to another manager`, {
          code: TRANSFORM_ERROR_CODES.FOREIGN_TRANSFORM,
          phase: operation,
          field,
          details: { entityId: target.id }
        });
      }
      if (target._state === TransformState.DESTROYED || !this._registry.has(target.id)) {
        throw this._error(`Transform '${target.id}' is destroyed`, {
          code: TRANSFORM_ERROR_CODES.TRANSFORM_DESTROYED,
          phase: operation,
          field,
          details: { entityId: target.id }
        });
      }
      return this._registry.get(target.id);
    }

    const id = identityOf(target);
    if (id === null) {
      throw this._error('Target must be an identity or Transform instance', {
        code: TRANSFORM_ERROR_CODES.INVALID_ENTITY,
        phase: operation,
        field
      });
    }
    if (
      target !== null &&
      typeof target === 'object' &&
      target._owner instanceof TransformManager &&
      target._owner !== this
    ) {
      throw this._error(`Entity '${id}' belongs to another transform manager`, {
        code: TRANSFORM_ERROR_CODES.FOREIGN_TRANSFORM,
        phase: operation,
        field,
        details: { entityId: id }
      });
    }
    if (this._registry.has(id)) {
      return this._registry.get(id);
    }
    if (this._destroyedIds.has(id)) {
      throw this._error(`Transform '${id}' is destroyed`, {
        code: TRANSFORM_ERROR_CODES.TRANSFORM_DESTROYED,
        phase: operation,
        field,
        details: { entityId: id }
      });
    }
    throw this._error(`Unknown transform '${id}'`, {
      code: TRANSFORM_ERROR_CODES.UNKNOWN_TRANSFORM,
      phase: operation,
      field,
      details: { entityId: id }
    });
  }

  _guard(operation) {
    if (this._state === TransformManagerState.DISPOSED) {
      throw this._error(`Cannot ${operation} a disposed transform manager`, {
        code: TRANSFORM_ERROR_CODES.MANAGER_DISPOSED,
        phase: operation,
        field: 'state',
        details: { state: TransformManagerState.DISPOSED }
      });
    }
  }

  _invalidTransition(operation, to) {
    return this._error(`Cannot ${operation} from ${this._state} to ${to}`, {
      code: TRANSFORM_ERROR_CODES.INVALID_TRANSITION,
      phase: 'lifecycle',
      field: 'state',
      details: { from: this._state, to, operation }
    });
  }

  _candidateId(target) {
    return identityOf(target);
  }

  _details(entityId) {
    return entityId === null ? {} : { entityId };
  }

  _error(message, options) {
    return new TransformError(options.code, message, options);
  }

  _recordOperation(operation, context = {}) {
    this._operationSequence += 1;
    this._lastOperation = TransformDiagnostics.operation({
      sequence: this._operationSequence,
      operation,
      entityId: context.entityId ?? null,
      parentId: context.parentId ?? null,
      outcome: context.outcome ?? 'success',
      code: context.code ?? null,
      phase: context.phase ?? null,
      field: context.field ?? null
    });
    this._invalidateDiagnostics();
    return this._lastOperation;
  }

  _reject(operation, error, context = {}) {
    const details = error.details ?? {};
    const entityId = context.entityId ?? details.entityId ?? null;
    const parentId = context.parentId ?? details.parentId ?? null;
    this._lastFailure = TransformDiagnostics.failure({
      code: error.code,
      message: error.message,
      phase: error.phase ?? operation,
      field: error.field ?? null,
      entityId,
      parentId
    });
    this._recordOperation(operation, {
      entityId,
      parentId,
      outcome: 'rejected',
      code: error.code,
      phase: error.phase ?? operation,
      field: error.field ?? null
    });
    throw error;
  }

  _invalidateDiagnostics() {
    this._diagnosticsCache = null;
  }
}
