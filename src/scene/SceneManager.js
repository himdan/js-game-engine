import { SceneError, SCENE_ERROR_CODES } from '../errors/SceneError.js';
import { ManagerState, SceneState } from './config.js';
import { Scene } from './Scene.js';
import { SceneDiagnostics } from './SceneDiagnostics.js';

function failureMessage(error) {
  return error?.message ?? String(error);
}

/** Flat registry and lifecycle owner: exactly one scene is active at a time. */
export class SceneManager {
  constructor() {
    this._state = ManagerState.DETACHED;
    this._registry = new Map();
    this._activeScene = null;
    this._notifying = false;
    this._notificationName = null;
    this._frameNumber = null;
    this._skipRenderFrame = null;
    this._lastTiming = null;
    this._lastTransition = null;
    this._lastFailure = null;
    this._diagnosticsCache = null;
    this._transitionSequence = 0;
  }

  get state() {
    return this._state;
  }

  get sceneNames() {
    return Object.freeze([...this._registry.keys()]);
  }

  get activeScene() {
    return this._state === ManagerState.ACTIVE ? this._activeScene?.name ?? null : null;
  }

  get diagnostics() {
    if (this._diagnosticsCache === null) {
      this._diagnosticsCache = SceneDiagnostics.snapshot({
        state: this._state,
        sceneNames: this._state === ManagerState.DISPOSED ? [] : [...this._registry.keys()],
        activeScene: this.activeScene,
        lastTransition: this._lastTransition,
        lastNotificationFailure: this._lastFailure
      });
    }
    return this._diagnosticsCache;
  }

  attach() {
    this._assertReentrant('attach');
    this._assertNotDisposed('attach');
    if (this._state === ManagerState.ACTIVE || this._state === ManagerState.SUSPENDED) {
      return this;
    }
    this._state = ManagerState.ACTIVE;
    this._invalidateDiagnostics();
    return this;
  }

  register(scene) {
    this._assertReentrant('register');
    this._assertNotDisposed('register');
    if (!(scene instanceof Scene)) {
      throw this._error('Expected a Scene instance', {
        code: SCENE_ERROR_CODES.INVALID_SCENE_NAME,
        phase: 'register',
        field: 'scene'
      });
    }
    if (scene.state === SceneState.DISPOSED) {
      throw this._error(`Scene '${scene.name}' is disposed`, {
        code: SCENE_ERROR_CODES.SCENE_DISPOSED,
        phase: 'register',
        field: scene.name
      });
    }
    if (scene.owner !== null && scene.owner !== this) {
      throw this._error(`Scene '${scene.name}' belongs to another manager`, {
        code: SCENE_ERROR_CODES.INVALID_TRANSITION,
        phase: 'register',
        field: scene.name
      });
    }
    if (this._registry.has(scene.name)) {
      throw this._error(`Scene name '${scene.name}' is already registered`, {
        code: SCENE_ERROR_CODES.DUPLICATE_SCENE_NAME,
        phase: 'register',
        field: scene.name
      });
    }

    scene._setState(SceneState.REGISTERED);
    scene._setOwner(this);
    this._registry.set(scene.name, scene);
    this._invalidateDiagnostics();
    return this;
  }

  activate(name, timing = null) {
    this._assertReentrant('activate');
    this._assertNotDisposed('activate');
    if (this._state === ManagerState.SUSPENDED) {
      this._rejectActivation(name, this._error(`Scenes are paused; cannot activate '${name}'`, {
        code: SCENE_ERROR_CODES.SCENE_PAUSED,
        phase: 'activate',
        field: typeof name === 'string' ? name : 'name'
      }));
    }

    const requested = typeof name === 'string' ? name.trim() : name;
    if (typeof requested !== 'string' || requested.length === 0) {
      this._rejectActivation(requested, this._error('Scene name must be a non-empty string', {
        code: SCENE_ERROR_CODES.INVALID_SCENE_NAME,
        phase: 'activate',
        field: typeof name === 'string' ? name : 'name'
      }));
    }
    if (this._activeScene?.name === requested) {
      return this;
    }

    const scene = this._registry.get(requested);
    if (scene === undefined) {
      this._rejectActivation(requested, this._error(`Unknown scene '${requested}'`, {
        code: SCENE_ERROR_CODES.UNKNOWN_SCENE,
        phase: 'activate',
        field: requested
      }));
    }
    if (scene.state === SceneState.DISPOSED) {
      this._rejectActivation(requested, this._error(`Scene '${requested}' is disposed`, {
        code: SCENE_ERROR_CODES.SCENE_DISPOSED,
        phase: 'activate',
        field: requested
      }));
    }

    if (timing !== null) {
      this._lastTiming = timing;
    }
    const previous = this._activeScene;
    const previousState = scene.state;
    const order = [];

    if (previous) {
      order.push({ notification: 'onExit', scene: previous.name });
      try {
        this._notify(previous, 'onExit', this._lastTiming);
      } catch (error) {
        this._recordTransition({
          sequence: this._nextSequence(),
          from: previous.name,
          to: requested,
          order,
          outcome: 'rejected',
          code: SCENE_ERROR_CODES.NOTIFICATION_FAILED,
          phase: 'exit',
          field: previous.name
        });
        throw this._error(failureMessage(error), {
          code: SCENE_ERROR_CODES.NOTIFICATION_FAILED,
          phase: 'exit',
          field: previous.name,
          details: { notification: 'onExit', message: failureMessage(error) }
        });
      }
      previous._setState(SceneState.SUSPENDED);
      this._activeScene = null;
    }

    scene._setState(SceneState.ACTIVE);
    this._activeScene = scene;
    order.push({ notification: 'onEnter', scene: scene.name });
    try {
      this._notify(scene, 'onEnter', this._lastTiming);
    } catch (error) {
      scene._setState(previousState);
      if (previous) {
        previous._setState(SceneState.ACTIVE);
        this._activeScene = previous;
      } else {
        this._activeScene = null;
      }
      this._recordTransition({
        sequence: this._nextSequence(),
        from: previous?.name ?? null,
        to: requested,
        order,
        outcome: 'rejected',
        code: SCENE_ERROR_CODES.NOTIFICATION_FAILED,
        phase: 'enter',
        field: scene.name,
        restored: previous?.name ?? null
      });
      throw this._error(failureMessage(error), {
        code: SCENE_ERROR_CODES.NOTIFICATION_FAILED,
        phase: 'enter',
        field: scene.name,
        details: { notification: 'onEnter', message: failureMessage(error) }
      });
    }

    this._recordTransition({
      sequence: this._nextSequence(),
      from: previous?.name ?? null,
      to: requested,
      order,
      outcome: 'success'
    });
    return this;
  }

  _notify(scene, notification, timing) {
    const callback = scene.notifications[notification];
    if (typeof callback !== 'function') {
      return;
    }
    this._notifying = true;
    this._notificationName = notification;
    try {
      callback(timing, scene);
    } finally {
      this._notifying = false;
      this._notificationName = null;
    }
  }

  _error(message, options = {}) {
    return new SceneError(options.code, message, options);
  }

  _assertNotDisposed(operation) {
    if (this._state === ManagerState.DISPOSED) {
      throw this._error(`Cannot ${operation} a disposed scene manager`, {
        code: SCENE_ERROR_CODES.MANAGER_DISPOSED,
        phase: operation,
        field: operation
      });
    }
  }

  _assertReentrant(operation) {
    if (this._notifying) {
      throw this._error(`Cannot ${operation} during a scene notification`, {
        code: SCENE_ERROR_CODES.REENTRANT_NOTIFICATION,
        phase: operation,
        field: operation,
        details: { notification: this._notificationName ?? 'unknown' }
      });
    }
  }

  _nextSequence() {
    this._transitionSequence += 1;
    return this._transitionSequence;
  }

  _recordTransition(input) {
    this._lastTransition = SceneDiagnostics.transition(input);
    this._invalidateDiagnostics();
  }

  _rejectActivation(name, error) {
    this._recordTransition({
      sequence: this._nextSequence(),
      from: this._activeScene?.name ?? null,
      to: name,
      order: [],
      outcome: 'rejected',
      code: error.code,
      phase: error.phase,
      field: error.field
    });
    throw error;
  }

  _invalidateDiagnostics() {
    this._diagnosticsCache = null;
  }
}
