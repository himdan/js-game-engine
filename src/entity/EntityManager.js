import { EntityError, ENTITY_ERROR_CODES } from '../errors/EntityError.js';
import { EngineError, ERROR_CODES } from '../errors/EngineError.js';
import {
  EntityManagerState,
  EntityState,
  RELEASE_REASONS
} from './config.js';
import { Entity } from './Entity.js';
import { EntityDiagnostics } from './EntityDiagnostics.js';

function failureMessage(error) {
  return error?.message ?? String(error);
}

function validName(name) {
  return typeof name === 'string' && name.trim().length > 0;
}

/** Registry, component authority, deterministic query engine and lifecycle owner. */
export class EntityManager {
  constructor() {
    this._state = EntityManagerState.DETACHED;
    this._registry = new Map();
    this._destroyedIds = new Set();
    this._releasedIds = new Set();
    this._nextId = 0;
    this._operationSequence = 0;
    this._lastOperation = null;
    this._lastFailure = null;
    this._lastReleaseFailure = null;
    this._releasing = false;
    this._diagnosticsCache = null;
    this._transformObserver = null;
    this._cameraObserver = null;
  }

  get state() {
    return this._state;
  }

  attachTransformObserver(observer) {
    if (
      observer === null ||
      typeof observer !== 'object' ||
      typeof observer.onEntityDestroyed !== 'function' ||
      typeof observer.onEntityManagerDisposed !== 'function'
    ) {
      throw new EngineError(
        ERROR_CODES.INVALID_TRANSITION,
        'Invalid transform observer',
        { phase: 'lifecycle' }
      );
    }
    if (this._transformObserver !== null && this._transformObserver !== observer) {
      throw new EngineError(
        ERROR_CODES.INVALID_TRANSITION,
        'A different transform observer is already attached',
        { phase: 'lifecycle' }
      );
    }
    this._transformObserver = observer;
    return this;
  }

  attachCameraObserver(observer) {
    if (
      observer === null ||
      typeof observer !== 'object' ||
      typeof observer.onEntityDestroyed !== 'function' ||
      typeof observer.onEntityManagerDisposed !== 'function'
    ) {
      throw new EngineError(
        ERROR_CODES.INVALID_TRANSITION,
        'Invalid camera observer',
        { phase: 'lifecycle' }
      );
    }
    if (this._cameraObserver !== null && this._cameraObserver !== observer) {
      throw new EngineError(
        ERROR_CODES.INVALID_TRANSITION,
        'A different camera observer is already attached',
        { phase: 'lifecycle' }
      );
    }
    this._cameraObserver = observer;
    return this;
  }

  get entityIds() {
    return Object.freeze([...this._registry.keys()]);
  }

  get diagnostics() {
    if (this._diagnosticsCache === null) {
      let componentCount = 0;
      let activeCount = 0;
      for (const entity of this._registry.values()) {
        componentCount += entity._components.size;
        if (entity.active) activeCount += 1;
      }
      const entityCount = this._registry.size;
      this._diagnosticsCache = EntityDiagnostics.snapshot({
        state: this._state,
        entityCount,
        entityIds: [...this._registry.keys()],
        componentCount,
        activeCount,
        inactiveCount: entityCount - activeCount,
        lastOperation: this._lastOperation,
        lastFailure: this._lastFailure ?? null,
        lastReleaseFailure: this._lastReleaseFailure
      });
    }
    return this._diagnosticsCache;
  }

  attach() {
    try {
      this._guard('lifecycle', true);
    } catch (error) {
      this._reject('lifecycle', error);
    }
    if (this._state === EntityManagerState.ACTIVE || this._state === EntityManagerState.SUSPENDED) {
      return this;
    }
    if (this._state !== EntityManagerState.DETACHED) {
      this._reject('lifecycle', this._invalidTransition('attach', EntityManagerState.ACTIVE));
    }
    this._state = EntityManagerState.ACTIVE;
    this._recordOperation('lifecycle');
    return this;
  }

  suspend() {
    try {
      this._guard('lifecycle', true);
    } catch (error) {
      this._reject('lifecycle', error);
    }
    if (this._state !== EntityManagerState.ACTIVE) {
      this._reject('lifecycle', this._invalidTransition('suspend', EntityManagerState.SUSPENDED));
    }
    this._state = EntityManagerState.SUSPENDED;
    this._recordOperation('lifecycle');
    return this;
  }

  resume() {
    try {
      this._guard('lifecycle', true);
    } catch (error) {
      this._reject('lifecycle', error);
    }
    if (this._state !== EntityManagerState.SUSPENDED) {
      this._reject('lifecycle', this._invalidTransition('resume', EntityManagerState.ACTIVE));
    }
    this._state = EntityManagerState.ACTIVE;
    this._recordOperation('lifecycle');
    return this;
  }

  createEntity() {
    try {
      this._guard('create', true);
    } catch (error) {
      this._reject('create', error);
    }
    const id = `e${(this._nextId += 1)}`;
    const entity = new Entity(id, this);
    this._registry.set(id, entity);
    this._recordOperation('create', { entityId: id });
    return entity;
  }

  getEntity(target) {
    try {
      this._guard('get', false);
      return this._resolveTarget(target, 'get');
    } catch (error) {
      this._reject('get', error, { entityId: this._candidateId(target) });
    }
  }

  hasEntity(target) {
    try {
      return this._resolveTarget(target, 'has').state === EntityState.LIVE;
    } catch {
      return false;
    }
  }

  attachComponent(target, name, value) {
    let key = null;
    try {
      this._guard('attach', true);
      key = this._normalizeName(name, 'attach');
      this._validateValue(value, 'attach');
      const entity = this._resolveTarget(target, 'attach');
      const previous = entity._components.has(key) ? entity._components.get(key) : undefined;
      entity._components.set(key, value);
      if (previous !== undefined) {
        this._releaseValue(entity.id, key, previous, RELEASE_REASONS.REPLACE);
      }
    } catch (error) {
      this._reject('attach', error, {
        entityId: this._candidateId(target),
        componentName: key
      });
    }
    this._recordOperation('attach', {
      entityId: this._candidateId(target),
      componentName: key
    });
    return this;
  }

  getComponent(target, name) {
    let key = null;
    try {
      this._guard('get', false);
      key = this._normalizeName(name, 'get');
      const entity = this._resolveTarget(target, 'get');
      if (!entity._components.has(key)) {
        throw this._error(
          `Entity '${entity.id}' has no component '${key}'`,
          {
            code: ENTITY_ERROR_CODES.UNKNOWN_COMPONENT,
            phase: 'get',
            field: key,
            details: { entityId: entity.id }
          }
        );
      }
      return entity._components.get(key);
    } catch (error) {
      this._reject('get', error, {
        entityId: this._candidateId(target),
        componentName: key
      });
    }
  }

  removeComponent(target, name) {
    let key = null;
    let id = null;
    try {
      this._guard('remove', true);
      key = this._normalizeName(name, 'remove');
      const entity = this._resolveTarget(target, 'remove');
      id = entity.id;
      if (!entity._components.has(key)) {
        throw this._error(
          `Entity '${id}' has no component '${key}'`,
          {
            code: ENTITY_ERROR_CODES.UNKNOWN_COMPONENT,
            phase: 'remove',
            field: key,
            details: { entityId: id }
          }
        );
      }
      const value = entity._components.get(key);
      entity._components.delete(key);
      this._releaseValue(id, key, value, RELEASE_REASONS.REMOVE);
    } catch (error) {
      this._reject('remove', error, {
        entityId: this._candidateId(target),
        componentName: key
      });
    }
    this._recordOperation('remove', { entityId: id, componentName: key });
    return this;
  }

  query(requiredNames) {
    let normalized = [];
    try {
      this._guard('query', true);
      if (!Array.isArray(requiredNames) || requiredNames.length === 0) {
        throw this._queryError();
      }
      const seen = new Set();
      for (const requirement of requiredNames) {
        if (!validName(requirement)) {
          throw this._queryError();
        }
        seen.add(requirement.trim());
      }
      normalized = [...seen];
    } catch (error) {
      this._reject('query', error);
    }

    const identities = [];
    for (const entity of this._registry.values()) {
      if (normalized.every((name) => entity._components.has(name))) {
        identities.push(entity.id);
      }
    }
    const result = Object.freeze(identities);
    this._recordOperation('query');
    return result;
  }

  getState(target) {
    let entityId = this._candidateId(target);
    try {
      this._guard('getState', false);
      const entity = this._resolveTarget(target, 'getState');
      entityId = entity.id;
      return Object.freeze({
        id: entity.id,
        state: entity.state,
        active: entity.active,
        componentNames: entity.componentNames
      });
    } catch (error) {
      this._reject('getState', error, { entityId });
    }
  }

  isActive(target) {
    let entityId = this._candidateId(target);
    try {
      this._guard('isActive', false);
      return this._resolveTarget(target, 'isActive').active;
    } catch (error) {
      this._reject('isActive', error, { entityId });
    }
  }

  setActive(target, active) {
    let entityId = this._candidateId(target);
    try {
      this._guard('setActive', true);
      if (typeof active !== 'boolean') {
        throw this._error('active must be a strict boolean', {
          code: ENTITY_ERROR_CODES.INVALID_ACTIVE_VALUE,
          phase: 'setActive',
          field: 'active',
          details: { valueKind: active === null ? 'null' : typeof active }
        });
      }
      const entity = this._resolveTarget(target, 'setActive');
      entityId = entity.id;
      if (entity.active !== active) {
        entity._active = active;
        this._invalidateDiagnostics();
      }
      this._recordOperation('setActive', { entityId });
      return this.getState(entity.id);
    } catch (error) {
      this._reject('setActive', error, { entityId });
    }
  }

  destroyEntity(target) {
    let id = null;
    try {
      this._guard('destroy', true);
      const entity = this._resolveTarget(target, 'destroy');
      id = entity.id;
      this._destroyEntityInternal(entity, RELEASE_REASONS.DESTROY);
    } catch (error) {
      this._reject('destroy', error, { entityId: this._candidateId(target) });
    }
    this._recordOperation('destroy', { entityId: id });
    return this;
  }

  dispose() {
    try {
      this._guard('dispose', true);
    } catch (error) {
      this._reject('dispose', error);
    }
    this._state = EntityManagerState.DISPOSED;
    for (const entity of [...this._registry.values()]) {
      this._destroyEntityInternal(entity, RELEASE_REASONS.DISPOSE);
    }
    if (this._transformObserver !== null) {
      this._transformObserver.onEntityManagerDisposed();
      this._transformObserver = null;
    }
    if (this._cameraObserver !== null) {
      this._cameraObserver.onEntityManagerDisposed();
      this._cameraObserver = null;
    }
    this._recordOperation('dispose');
    return this;
  }

  _destroyEntityInternal(entity, reason) {
    this._registry.delete(entity.id);
    this._destroyedIds.add(entity.id);
    entity._setState(EntityState.DESTROYED);
    const entries = [...entity._components.entries()];
    entity._components.clear();
    for (const [name, value] of entries) {
      this._releaseValue(entity.id, name, value, reason);
    }
    this._invalidateDiagnostics();
    if (this._transformObserver !== null) {
      this._transformObserver.onEntityDestroyed(entity.id);
    }
    if (this._cameraObserver !== null) {
      this._cameraObserver.onEntityDestroyed(entity.id);
    }
  }

  _releaseValue(entityId, componentName, value, reason) {
    const notification =
      typeof value.release === 'function'
        ? 'release'
        : typeof value.dispose === 'function'
          ? 'dispose'
          : null;
    if (notification === null) {
      return;
    }
    const context = Object.freeze({ entityId, componentName, reason });
    this._releasing = true;
    try {
      value[notification](context);
    } catch (error) {
      this._lastReleaseFailure = EntityDiagnostics.releaseFailure({
        code: ENTITY_ERROR_CODES.RELEASE_FAILED,
        message: failureMessage(error),
        phase: 'release',
        entityId,
        componentName,
        notification
      });
      this._invalidateDiagnostics();
    } finally {
      this._releasing = false;
    }
  }

  _resolveTarget(target, operation) {
    if (typeof target === 'string') {
      const id = target.trim();
      if (id.length === 0) {
        throw this._invalidEntity(operation);
      }
      if (this._registry.has(id)) {
        return this._registry.get(id);
      }
      if (this._destroyedIds.has(id)) {
        throw this._error(`Entity '${id}' is destroyed`, {
          code: ENTITY_ERROR_CODES.ENTITY_DESTROYED,
          phase: operation,
          field: id
        });
      }
      if (this._releasedIds.has(id)) {
        throw this._error(`Entity '${id}' is released`, {
          code: ENTITY_ERROR_CODES.ENTITY_RELEASED,
          phase: operation,
          field: id
        });
      }
      throw this._error(`Unknown entity '${id}'`, {
        code: ENTITY_ERROR_CODES.UNKNOWN_ENTITY,
        phase: operation,
        field: id
      });
    }
    if (target instanceof Entity) {
      if (target._owner !== this) {
        throw this._error(`Entity '${target.id}' belongs to another manager`, {
          code: ENTITY_ERROR_CODES.FOREIGN_ENTITY,
          phase: operation,
          field: target.id
        });
      }
      if (target.state === EntityState.DESTROYED || !this._registry.has(target.id)) {
        throw this._error(`Entity '${target.id}' is destroyed`, {
          code: ENTITY_ERROR_CODES.ENTITY_DESTROYED,
          phase: operation,
          field: target.id
        });
      }
      return target;
    }
    throw this._invalidEntity(operation);
  }

  _invalidEntity(operation) {
    const isActivation = operation === 'setActive' || operation === 'isActive' || operation === 'getState';
    return this._error('Target must be an entity identity or Entity instance', {
      code: isActivation ? ENTITY_ERROR_CODES.INVALID_TARGET : ENTITY_ERROR_CODES.INVALID_ENTITY,
      phase: operation,
      field: 'target'
    });
  }

  _normalizeName(name, operation) {
    if (!validName(name)) {
      throw this._error('Component name must be a non-empty string', {
        code: ENTITY_ERROR_CODES.INVALID_COMPONENT_NAME,
        phase: operation,
        field: 'componentName'
      });
    }
    return name.trim();
  }

  _validateValue(value, operation) {
    if (value === null || typeof value !== 'object') {
      throw this._error('Component value must be a non-null object', {
        code: ENTITY_ERROR_CODES.INVALID_COMPONENT_DATA,
        phase: operation,
        field: 'value'
      });
    }
    return value;
  }

  _queryError() {
    return this._error('Query requires a non-empty array of valid component names', {
      code: ENTITY_ERROR_CODES.INVALID_QUERY,
      phase: 'query',
      field: 'requiredNames'
    });
  }

  _candidateId(target) {
    if (typeof target === 'string') {
      return target.trim() || null;
    }
    return target instanceof Entity ? target.id : null;
  }

  _guard(operation, mutable) {
    this._assertNotDisposed(operation);
    if (mutable) {
      this._assertNotReleasing(operation);
    }
  }

  _assertNotDisposed(operation) {
    if (this._state === EntityManagerState.DISPOSED) {
      throw this._error(`Cannot ${operation} a disposed entity manager`, {
        code: ENTITY_ERROR_CODES.MANAGER_DISPOSED,
        phase: operation,
        field: operation
      });
    }
  }

  _assertNotReleasing(operation) {
    if (this._releasing) {
      throw this._error(`Cannot ${operation} during a component release`, {
        code: ENTITY_ERROR_CODES.REENTRANT_RELEASE,
        phase: operation,
        field: operation
      });
    }
  }

  _invalidTransition(operation, to) {
    return this._error(`Cannot ${operation} from ${this._state} to ${to}`, {
      code: ENTITY_ERROR_CODES.INVALID_TRANSITION,
      phase: 'lifecycle',
      field: 'state',
      details: { from: this._state, to, operation }
    });
  }

  _error(message, options) {
    return new EntityError(options.code, message, options);
  }

  _recordOperation(operation, context = {}) {
    this._operationSequence += 1;
    this._lastOperation = EntityDiagnostics.operation({
      sequence: this._operationSequence,
      operation,
      entityId: context.entityId ?? null,
      componentName: context.componentName ?? null,
      outcome: context.outcome ?? 'success',
      code: context.code ?? null,
      phase: context.phase ?? null,
      field: context.field ?? null
    });
    this._invalidateDiagnostics();
    return this._lastOperation;
  }

  _reject(operation, error, context = {}) {
    if (error instanceof EntityError && error.code !== ENTITY_ERROR_CODES.RELEASE_FAILED) {
      this._lastFailure = EntityDiagnostics.failure({
        code: error.code,
        message: error.message,
        phase: error.phase ?? operation,
        field: error.field ?? null,
        entityId: context.entityId ?? null,
        componentName: context.componentName ?? null
      });
    }
    this._recordOperation(operation, {
      ...context,
      outcome: 'rejected',
      code: error?.code ?? null,
      phase: error?.phase ?? operation,
      field: error?.field ?? null
    });
    throw error;
  }

  _invalidateDiagnostics() {
    this._diagnosticsCache = null;
  }
}
