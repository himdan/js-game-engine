import { CAMERA_ERROR_CODES, CameraError } from '../errors/CameraError.js';
import { Camera } from './Camera.js';
import { CameraDiagnostics } from './CameraDiagnostics.js';
import {
  clampPosition,
  screenToWorld as invertScreenPoint,
  stateSnapshot,
  validateBounds,
  validatePosition,
  validateRotation,
  validateViewport,
  validateZoom,
  worldToScreen as projectWorldToScreen
} from './CameraMath.js';
import { CameraManagerState, CameraState } from './config.js';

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

/** Registry, active camera owner, bounds owner, point resolver and lifecycle owner. */
export class CameraManager {
  constructor() {
    this._state = CameraManagerState.DETACHED;
    this._registry = new Map();
    this._destroyedIds = new Set();
    this._activeCameraId = null;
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

  get cameraIds() {
    return Object.freeze([...this._registry.keys()]);
  }

  get diagnostics() {
    if (this._diagnosticsCache === null) {
      this._diagnosticsCache = CameraDiagnostics.fromManager(this);
    }
    return this._diagnosticsCache;
  }

  attach() {
    try {
      this._assertNotDisposed('lifecycle');
      if (
        this._state === CameraManagerState.ACTIVE ||
        this._state === CameraManagerState.SUSPENDED
      ) {
        return this;
      }
      if (this._state !== CameraManagerState.DETACHED) {
        throw this._invalidTransition('attach', CameraManagerState.ACTIVE);
      }
      this._state = CameraManagerState.ACTIVE;
    } catch (error) {
      this._reject('lifecycle', error);
    }
    this._recordOperation('lifecycle');
    return this;
  }

  suspend() {
    try {
      this._assertNotDisposed('lifecycle');
      if (this._state === CameraManagerState.SUSPENDED) {
        return this;
      }
      if (this._state !== CameraManagerState.ACTIVE) {
        throw this._invalidTransition('suspend', CameraManagerState.SUSPENDED);
      }
      this._state = CameraManagerState.SUSPENDED;
    } catch (error) {
      this._reject('lifecycle', error);
    }
    this._recordOperation('lifecycle');
    return this;
  }

  resume() {
    try {
      this._assertNotDisposed('lifecycle');
      if (this._state === CameraManagerState.ACTIVE) {
        return this;
      }
      if (this._state !== CameraManagerState.SUSPENDED) {
        throw this._invalidTransition('resume', CameraManagerState.ACTIVE);
      }
      this._state = CameraManagerState.ACTIVE;
    } catch (error) {
      this._reject('lifecycle', error);
    }
    this._recordOperation('lifecycle');
    return this;
  }

  dispose() {
    if (this._state === CameraManagerState.DISPOSED) {
      return this;
    }
    try {
      for (const camera of this._registry.values()) {
        camera._state = CameraState.DESTROYED;
        camera._bounds = null;
        this._destroyedIds.add(camera.id);
      }
      this._registry.clear();
      this._activeCameraId = null;
      this._entityObserver = null;
      this._state = CameraManagerState.DISPOSED;
    } catch (error) {
      this._reject('dispose', error);
    }
    this._recordOperation('dispose');
    return this;
  }

  register(entity) {
    let cameraId = null;
    try {
      this._assertNotDisposed('register');
      if (entity instanceof Camera) {
        throw this._error('Cameras cannot be registered as entities', {
          code: CAMERA_ERROR_CODES.INVALID_ENTITY,
          phase: 'register',
          field: 'target'
        });
      }
      const owner = entity !== null && typeof entity === 'object' ? entity._owner : null;
      if (owner instanceof CameraManager && owner !== this) {
        throw this._error('Entity belongs to another camera manager', {
          code: CAMERA_ERROR_CODES.FOREIGN_CAMERA,
          phase: 'register',
          field: 'target'
        });
      }
      cameraId = identityOf(entity);
      if (cameraId === null) {
        throw this._error('Registration requires a non-empty entity identity', {
          code: CAMERA_ERROR_CODES.INVALID_ENTITY,
          phase: 'register',
          field: 'target'
        });
      }
      if (this._registry.has(cameraId) || this._destroyedIds.has(cameraId)) {
        throw this._error(`Camera '${cameraId}' is already registered`, {
          code: CAMERA_ERROR_CODES.DUPLICATE_CAMERA,
          phase: 'register',
          field: 'target',
          details: { cameraId }
        });
      }

      const wasEmpty = this._registry.size === 0;
      this._nextRegistration += 1;
      const camera = new Camera(cameraId, this, this._nextRegistration);
      this._registry.set(cameraId, camera);
      if (wasEmpty) {
        this._activeCameraId = cameraId;
      }
    } catch (error) {
      this._reject('register', error, { cameraId });
    }
    this._recordOperation('register', { cameraId });
    return this._registry.get(cameraId);
  }

  getState(target) {
    let cameraId = null;
    try {
      this._assertNotDisposed('getState');
      const camera = this._resolveReadTarget(target, 'getState');
      cameraId = camera.id;
      return stateSnapshot(camera);
    } catch (error) {
      this._reject('getState', error, { cameraId });
    }
  }

  worldToScreen(point, target) {
    let cameraId = null;
    let result;
    try {
      this._assertNotDisposed('worldToScreen');
      const camera = this._resolveReadTarget(target, 'worldToScreen');
      cameraId = camera.id;
      result = projectWorldToScreen(point, camera, 'worldToScreen', { cameraId });
    } catch (error) {
      this._reject('worldToScreen', error, { cameraId });
    }
    this._recordOperation('worldToScreen', { cameraId });
    return result;
  }

  screenToWorld(point, target) {
    let cameraId = null;
    let result;
    try {
      this._assertNotDisposed('screenToWorld');
      const camera = this._resolveReadTarget(target, 'screenToWorld');
      cameraId = camera.id;
      result = invertScreenPoint(point, camera, 'screenToWorld', { cameraId });
    } catch (error) {
      this._reject('screenToWorld', error, { cameraId });
    }
    this._recordOperation('screenToWorld', { cameraId });
    return result;
  }

  setPosition(target, x, y) {
    let cameraId = this._candidateId(target);
    try {
      this._assertNotDisposed('setPosition');
      const camera = this._resolveTarget(target, 'setPosition');
      cameraId = camera.id;
      validatePosition(x, y, 'setPosition', { cameraId });
      const position =
        camera._bounds === null
          ? { x, y }
          : clampPosition({ x, y }, camera._viewport, camera._zoom, camera._bounds, 'setPosition', {
              cameraId
            });
      camera._position.x = position.x;
      camera._position.y = position.y;
    } catch (error) {
      this._reject('setPosition', error, { cameraId });
    }
    this._recordOperation('setPosition', { cameraId });
    return this;
  }

  setRotation(target, radians) {
    let cameraId = this._candidateId(target);
    try {
      this._assertNotDisposed('setRotation');
      const camera = this._resolveTarget(target, 'setRotation');
      cameraId = camera.id;
      validateRotation(radians, 'setRotation', { cameraId });
      camera._rotation = radians;
    } catch (error) {
      this._reject('setRotation', error, { cameraId });
    }
    this._recordOperation('setRotation', { cameraId });
    return this;
  }

  setZoom(target, zoom) {
    let cameraId = this._candidateId(target);
    try {
      this._assertNotDisposed('setZoom');
      const camera = this._resolveTarget(target, 'setZoom');
      cameraId = camera.id;
      validateZoom(zoom, 'setZoom', { cameraId });
      const position =
        camera._bounds === null
          ? null
          : clampPosition(
              camera._position,
              camera._viewport,
              zoom,
              camera._bounds,
              'setZoom',
              { cameraId }
            );
      camera._zoom = zoom;
      if (position !== null) {
        camera._position.x = position.x;
        camera._position.y = position.y;
      }
    } catch (error) {
      this._reject('setZoom', error, { cameraId });
    }
    this._recordOperation('setZoom', { cameraId });
    return this;
  }

  setViewport(target, width, height) {
    let cameraId = this._candidateId(target);
    try {
      this._assertNotDisposed('setViewport');
      const camera = this._resolveTarget(target, 'setViewport');
      cameraId = camera.id;
      validateViewport(width, height, 'setViewport', { cameraId });
      const viewport = { width, height };
      const position =
        camera._bounds === null
          ? null
          : clampPosition(camera._position, viewport, camera._zoom, camera._bounds, 'setViewport', {
              cameraId
            });
      camera._viewport.width = width;
      camera._viewport.height = height;
      if (position !== null) {
        camera._position.x = position.x;
        camera._position.y = position.y;
      }
    } catch (error) {
      this._reject('setViewport', error, { cameraId });
    }
    this._recordOperation('setViewport', { cameraId });
    return this;
  }

  setBounds(target, bounds) {
    if (bounds === null) {
      return this.clearBounds(target);
    }
    let cameraId = this._candidateId(target);
    try {
      this._assertNotDisposed('setBounds');
      const camera = this._resolveTarget(target, 'setBounds');
      cameraId = camera.id;
      const validBounds = validateBounds(bounds, 'setBounds', { cameraId });
      const position = clampPosition(
        camera._position,
        camera._viewport,
        camera._zoom,
        validBounds,
        'setBounds',
        { cameraId }
      );
      camera._bounds = validBounds;
      camera._position.x = position.x;
      camera._position.y = position.y;
    } catch (error) {
      this._reject('setBounds', error, { cameraId });
    }
    this._recordOperation('setBounds', { cameraId });
    return this;
  }

  clearBounds(target) {
    let cameraId = this._candidateId(target);
    try {
      this._assertNotDisposed('clearBounds');
      const camera = this._resolveTarget(target, 'clearBounds');
      cameraId = camera.id;
      camera._bounds = null;
    } catch (error) {
      this._reject('clearBounds', error, { cameraId });
    }
    this._recordOperation('clearBounds', { cameraId });
    return this;
  }

  hasCamera(target) {
    try {
      const camera = this._resolveTarget(target, 'has');
      return (
        camera._owner === this &&
        camera._state === CameraState.LIVE &&
        this._registry.get(camera.id) === camera
      );
    } catch {
      return false;
    }
  }

  getActive() {
    return this._activeCameraId === null
      ? null
      : (this._registry.get(this._activeCameraId) ?? null);
  }

  setActive(target) {
    let cameraId = this._candidateId(target);
    try {
      this._assertNotDisposed('setActive');
      const camera = this._resolveTarget(target, 'setActive');
      cameraId = camera.id;
      this._activeCameraId = cameraId;
    } catch (error) {
      this._reject('setActive', error, { cameraId });
    }
    this._recordOperation('setActive', { cameraId });
    return this;
  }

  clearActive() {
    try {
      this._assertNotDisposed('clearActive');
      this._activeCameraId = null;
    } catch (error) {
      this._reject('clearActive', error);
    }
    this._recordOperation('clearActive');
    return this;
  }

  onEntityDestroyed(entityId) {
    if (this._state === CameraManagerState.DISPOSED) {
      return this;
    }
    const id = identityOf(entityId);
    const camera = id === null ? undefined : this._registry.get(id);
    if (camera === undefined) {
      return this;
    }
    camera._state = CameraState.DESTROYED;
    camera._bounds = null;
    this._registry.delete(id);
    this._destroyedIds.add(id);
    if (this._activeCameraId === id) {
      this._activeCameraId = this._firstLiveCameraId();
    }
    this._recordOperation('destroy', { cameraId: id });
    return this;
  }

  onEntityManagerDisposed() {
    this._entityObserver = null;
    return this;
  }

  _firstLiveCameraId() {
    let first = null;
    for (const camera of this._registry.values()) {
      if (first === null || camera._registrationOrder < first._registrationOrder) {
        first = camera;
      }
    }
    return first === null ? null : first.id;
  }

  _resolveReadTarget(target, operation) {
    if (target === undefined) {
      if (this._activeCameraId === null) {
        throw this._error('No active camera is selected', {
          code: CAMERA_ERROR_CODES.NO_ACTIVE_CAMERA,
          phase: operation,
          field: 'target'
        });
      }
      return this._resolveTarget(this._activeCameraId, operation);
    }
    return this._resolveTarget(target, operation);
  }

  _resolveTarget(target, operation) {
    if (target instanceof Camera) {
      if (target._owner !== this) {
        throw this._error(`Camera '${target.id}' belongs to another manager`, {
          code: CAMERA_ERROR_CODES.FOREIGN_CAMERA,
          phase: operation,
          field: 'target',
          details: { cameraId: target.id }
        });
      }
      if (target._state === CameraState.DESTROYED || !this._registry.has(target.id)) {
        throw this._error(`Camera '${target.id}' is destroyed`, {
          code: CAMERA_ERROR_CODES.CAMERA_DESTROYED,
          phase: operation,
          field: 'target',
          details: { cameraId: target.id }
        });
      }
      return this._registry.get(target.id);
    }

    const id = identityOf(target);
    if (id === null) {
      throw this._error('Target must be an identity, entity-like object or Camera', {
        code: CAMERA_ERROR_CODES.INVALID_ENTITY,
        phase: operation,
        field: 'target'
      });
    }
    const owner = target !== null && typeof target === 'object' ? target._owner : null;
    if (owner instanceof CameraManager && owner !== this) {
      throw this._error(`Camera '${id}' belongs to another manager`, {
        code: CAMERA_ERROR_CODES.FOREIGN_CAMERA,
        phase: operation,
        field: 'target',
        details: { cameraId: id }
      });
    }
    if (this._registry.has(id)) {
      return this._registry.get(id);
    }
    if (this._destroyedIds.has(id)) {
      throw this._error(`Camera '${id}' is destroyed`, {
        code: CAMERA_ERROR_CODES.CAMERA_DESTROYED,
        phase: operation,
        field: 'target',
        details: { cameraId: id }
      });
    }
    throw this._error(`Unknown camera '${id}'`, {
      code: CAMERA_ERROR_CODES.UNKNOWN_CAMERA,
      phase: operation,
      field: 'target',
      details: { cameraId: id }
    });
  }

  _assertNotDisposed(operation) {
    if (this._state === CameraManagerState.DISPOSED) {
      throw this._error(`Cannot ${operation} a disposed camera manager`, {
        code: CAMERA_ERROR_CODES.MANAGER_DISPOSED,
        phase: operation,
        field: 'state',
        details: { state: CameraManagerState.DISPOSED }
      });
    }
  }

  _invalidTransition(operation, to) {
    return this._error(`Cannot ${operation} from ${this._state} to ${to}`, {
      code: CAMERA_ERROR_CODES.INVALID_TRANSITION,
      phase: 'lifecycle',
      field: 'state',
      details: { from: this._state, to, operation }
    });
  }

  _candidateId(target) {
    return identityOf(target);
  }

  _error(message, options) {
    return new CameraError(options.code, message, options);
  }

  _recordOperation(operation, context = {}) {
    this._operationSequence += 1;
    this._lastOperation = CameraDiagnostics.operation({
      sequence: this._operationSequence,
      operation,
      cameraId: context.cameraId ?? null,
      outcome: context.outcome ?? 'success',
      code: context.code ?? null,
      phase: context.phase ?? null,
      field: context.field ?? null
    });
    this._invalidateDiagnostics();
    return this._lastOperation;
  }

  _reject(operation, error, context = {}) {
    const cameraId = context.cameraId ?? error.details?.cameraId ?? null;
    const phase = error.phase ?? operation;
    this._lastFailure = CameraDiagnostics.failure({
      code: error.code,
      message: error.message,
      phase,
      field: error.field ?? null,
      cameraId
    });
    this._recordOperation(operation, {
      cameraId,
      outcome: 'rejected',
      code: error.code,
      phase,
      field: error.field ?? null
    });
    throw error;
  }

  _invalidateDiagnostics() {
    this._diagnosticsCache = null;
  }
}
