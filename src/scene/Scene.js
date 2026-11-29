import { SceneError, SCENE_ERROR_CODES } from '../errors/SceneError.js';
import { ManagerState, SCENE_NOTIFICATIONS, SceneState } from './config.js';

const NO_NOTIFICATIONS = Object.freeze({});

function validName(name) {
  return typeof name === 'string' && name.trim().length > 0;
}

/**
 * Opaque named container whose behavior is supplied through injected notifications.
 * Lifecycle state is owned by the SceneManager that registers the scene.
 */
export class Scene {
  constructor(name, notifications = {}) {
    if (!validName(name)) {
      throw new SceneError(
        SCENE_ERROR_CODES.INVALID_SCENE_NAME,
        'Scene name must be a non-empty string',
        { phase: 'construct', field: typeof name === 'string' ? name : 'name' }
      );
    }

    const supplied = notifications ?? {};
    const callbacks = {};
    for (const key of SCENE_NOTIFICATIONS) {
      const callback = supplied[key];
      if (callback === undefined) {
        continue;
      }
      if (typeof callback !== 'function') {
        throw new SceneError(
          SCENE_ERROR_CODES.INVALID_SCENE_NAME,
          `Scene notification ${key} must be a function`,
          { phase: 'construct', field: `notifications.${key}` }
        );
      }
      callbacks[key] = callback;
    }

    this._name = name.trim();
    this._notifications = Object.freeze(callbacks);
    this._state = SceneState.REGISTERED;
    this._owner = null;
    this._disposeCalls = 0;
  }

  get name() {
    return this._name;
  }

  get notifications() {
    return this._notifications === undefined ? NO_NOTIFICATIONS : this._notifications;
  }

  get state() {
    return this._state;
  }

  get owner() {
    return this._owner;
  }

  get disposeCalls() {
    return this._disposeCalls;
  }

  _setState(state) {
    this._state = state;
    return this;
  }

  _setOwner(owner) {
    this._owner = owner ?? null;
    return this;
  }

  /** Terminal scene disposal; reconciles the owning manager when one exists. */
  dispose() {
    if (this._state === SceneState.DISPOSED) {
      throw new SceneError(
        SCENE_ERROR_CODES.SCENE_DISPOSED,
        `Scene '${this.name}' is already disposed`,
        { phase: 'dispose', field: this.name }
      );
    }
    if (this._owner?._notifying) {
      throw new SceneError(
        SCENE_ERROR_CODES.REENTRANT_NOTIFICATION,
        `Cannot dispose scene '${this.name}' during a notification`,
        {
          phase: 'dispose',
          field: this.name,
          details: { notification: this._owner._notificationName ?? 'unknown' }
        }
      );
    }
    if (this._owner && this._owner.state !== ManagerState.DISPOSED) {
      this._owner._disposeSceneObject(this);
      return this;
    }
    this._disposeInternal();
    return this;
  }

  /** Invoked once by the owning manager; failure containment stays with the manager. */
  _disposeInternal() {
    if (this._state === SceneState.DISPOSED) {
      return false;
    }
    this._state = SceneState.DISPOSED;
    this._disposeCalls += 1;
    const callback = this._notifications.onDispose;
    if (typeof callback !== 'function') {
      return true;
    }
    try {
      callback(null, this);
    } catch (error) {
      this._owner?._recordContainedFailure(this, 'dispose', 'onDispose', error, null);
    }
    return true;
  }
}
