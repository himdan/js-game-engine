import { AssetManagerState } from '../asset/config.js';
import { CameraManagerState } from '../camera/config.js';
import { PhysicsManagerState } from '../physics/config.js';
import { RenderManagerState } from '../render/config.js';
import { RENDER_ERROR_CODES, RenderError } from '../errors/RenderError.js';
import { EventManagerState, LIFECYCLE_EVENT_TYPES } from '../events/config.js';
import { normalizeConfig } from '../config/EngineConfig.js';
import { EngineError, ERROR_CODES } from '../errors/EngineError.js';
import { RuntimeDiagnostics } from '../diagnostics/RuntimeDiagnostics.js';
import { detectBrowserEnvironment } from '../platform/BrowserEnvironment.js';
import { VisibilityController } from '../platform/VisibilityController.js';
import { Canvas2DRenderer } from '../renderer/Canvas2DRenderer.js';
import { Clock } from '../time/Clock.js';
import { TimeService } from '../time/TimeService.js';
import { InputState } from '../input/InputController.js';
import { ManagerState } from '../scene/config.js';
import { EntityManagerState } from '../entity/config.js';
import { TransformManagerState } from '../transform/config.js';
import { GameLoop } from './GameLoop.js';
import { assertTransition, LifecycleState } from './LifecycleState.js';

function defaultScheduler() {
  return {
    requestAnimationFrame: (callback) => globalThis.requestAnimationFrame(callback),
    cancelAnimationFrame: (handle) => globalThis.cancelAnimationFrame(handle)
  };
}

export class Engine {
  constructor(config, dependencies = {}) {
    const logger = dependencies.logger ?? console;
    const { config: normalized, diagnostics } = normalizeConfig(config, logger);

    this.config = normalized;
    this._logger = logger;
    this._diagnosticsNotices = diagnostics;
    this._state = LifecycleState.CREATED;
    this._lastError = null;
    this._input = null;
    this._scenes = null;
    this._entities = null;
    this._transforms = null;
    this._cameras = null;
    this._assets = null;
    this._physics = null;
    this._render = null;
    this._events = null;
    this._lifecycleEventSequence = 0;
    this._updateHook = null;
    this._renderHook = null;

    this._document = dependencies.document ?? globalThis.document;
    this._clock = dependencies.clock ?? new Clock();
    this._time = dependencies.time ?? new TimeService(this._clock);
    this._renderer =
      dependencies.renderer ?? new Canvas2DRenderer(this._document);
    this._scheduler = dependencies.scheduler ?? defaultScheduler();
    this._diagnostics = new RuntimeDiagnostics(this._time, normalized);

    this._visibility =
      dependencies.visibility ??
      new VisibilityController(this._document, {
        policy: normalized.backgroundBehavior,
        onHidden: () => this._handleHidden(),
        onVisible: () => this._handleVisible()
      });

    this._loop = new GameLoop({
      scheduler: this._scheduler,
      time: this._time,
      renderer: this._renderer,
      backgroundColor: normalized.backgroundColor,
      onError: (error) => this._handleRuntimeError(error)
    });
  }

  async initialize() {
    this._assertNotDisposed('initialize');
    assertTransition(this._state, LifecycleState.INITIALIZED, 'initialize');

    const missing = detectBrowserEnvironment({
      document: this._document,
      requestAnimationFrame: this._scheduler.requestAnimationFrame,
      cancelAnimationFrame: this._scheduler.cancelAnimationFrame,
      performance: { now: () => this._clock.now() }
    });
    if (missing.length > 0) {
      throw new EngineError(
        ERROR_CODES.INITIALIZATION_FAILED,
        `Missing browser capabilities: ${missing.join(', ')}`,
        { phase: 'initialization', details: { missing } }
      );
    }

    const surface =
      typeof this.config.canvas === 'string'
        ? this._document.querySelector(this.config.canvas)
        : this.config.canvas;

    await this._renderer.initialize(surface, this.config);
    this.resize(this.config.width, this.config.height);
    this._visibility.attach();
    if (this._entities !== null && this._entities.state === EntityManagerState.DETACHED) {
      this._entities.attach();
    }
    if (
      this._transforms !== null &&
      this._transforms.state === TransformManagerState.DETACHED
    ) {
      this._transforms.attach();
    }
    if (this._cameras !== null && this._cameras.state === CameraManagerState.DETACHED) {
      this._cameras.attach();
    }
    if (this._assets !== null && this._assets.state === AssetManagerState.DETACHED) {
      this._assets.attach();
    }
    if (this._physics !== null && this._physics.state === PhysicsManagerState.DETACHED) {
      this._physics.attach();
    }
    if (this._render !== null && this._render.state === RenderManagerState.DETACHED) {
      this._render.attach();
    }
    if (this._events !== null && this._events.state === EventManagerState.DETACHED) {
      this._events.attach();
    }
    this._wireTransformObserver();
    this._wireCameraObserver();
    this._wireRenderManagers();
    this._wirePhysicsEvents();
    this._scenes?.attach();
    this._input?.attach();
    this._state = LifecycleState.INITIALIZED;
    this._publishLifecycleEvent(LIFECYCLE_EVENT_TYPES.INIT, 'init');

    if (this.config.debug) {
      this._logger.debug({ code: 'LIFECYCLE', state: this._state });
    }
    if (this.config.autoStart) {
      this.start();
    }
    return this;
  }

  start() {
    this._assertNotDisposed('start');
    if (this._state === LifecycleState.RUNNING) {
      return;
    }
    assertTransition(this._state, LifecycleState.RUNNING, 'start');
    this._time.reset();
    this._state = LifecycleState.RUNNING;
    if (this._entities?.state === EntityManagerState.SUSPENDED) {
      this._entities.resume();
    }
    if (this._transforms?.state === TransformManagerState.SUSPENDED) {
      this._transforms.resume();
    }
    if (this._cameras?.state === CameraManagerState.SUSPENDED) {
      this._cameras.resume();
    }
    if (this._assets?.state === AssetManagerState.SUSPENDED) {
      this._assets.resume();
    }
    if (this._events?.state === EventManagerState.SUSPENDED) {
      this._events.resume();
    }
    if (this._scenes?.state === ManagerState.SUSPENDED) {
      this._scenes.resume();
    }
    if (this._input?.state === InputState.SUSPENDED) {
      this._input.resume();
    }
    this._loop.start();
    this._publishLifecycleEvent(LIFECYCLE_EVENT_TYPES.START, 'start');
  }

  pause() {
    this._assertNotDisposed('pause');
    if (this._state === LifecycleState.PAUSED) {
      return;
    }
    assertTransition(this._state, LifecycleState.PAUSED, 'pause');
    this._loop.stop();
    this._state = LifecycleState.PAUSED;
    if (this._entities?.state === EntityManagerState.ACTIVE) {
      this._entities.suspend();
    }
    if (this._transforms?.state === TransformManagerState.ACTIVE) {
      this._transforms.suspend();
    }
    if (this._cameras?.state === CameraManagerState.ACTIVE) {
      this._cameras.suspend();
    }
    if (this._assets?.state === AssetManagerState.ACTIVE) {
      this._assets.suspend();
    }
    if (this._physics?.state === PhysicsManagerState.ACTIVE) {
      this._physics.suspend();
    }
    if (this._render?.state === RenderManagerState.ACTIVE) {
      this._render.suspend();
    }
    if (this._events?.state === EventManagerState.ACTIVE) {
      this._events.suspend();
    }
    if (this._scenes?.state === ManagerState.ACTIVE) {
      this._scenes.suspend();
    }
    if (this._input?.state === InputState.ACTIVE) {
      this._input.suspend();
    }
    this._publishLifecycleEvent(LIFECYCLE_EVENT_TYPES.PAUSE, 'pause');
  }

  resume() {
    this._assertNotDisposed('resume');
    if (this._state === LifecycleState.RUNNING) {
      return;
    }
    assertTransition(this._state, LifecycleState.RUNNING, 'resume');
    this._time.reset();
    this._state = LifecycleState.RUNNING;
    if (this._entities?.state === EntityManagerState.SUSPENDED) {
      this._entities.resume();
    }
    if (this._transforms?.state === TransformManagerState.SUSPENDED) {
      this._transforms.resume();
    }
    if (this._cameras?.state === CameraManagerState.SUSPENDED) {
      this._cameras.resume();
    }
    if (this._assets?.state === AssetManagerState.SUSPENDED) {
      this._assets.resume();
    }
    if (this._physics?.state === PhysicsManagerState.SUSPENDED) {
      this._physics.resume();
    }
    if (this._render?.state === RenderManagerState.SUSPENDED) {
      this._render.resume();
    }
    if (this._events?.state === EventManagerState.SUSPENDED) {
      this._events.resume();
    }
    if (this._scenes?.state === ManagerState.SUSPENDED) {
      this._scenes.resume();
    }
    if (this._input?.state === InputState.SUSPENDED) {
      this._input.resume();
    }
    this._loop.start();
    this._publishLifecycleEvent(LIFECYCLE_EVENT_TYPES.RESUME, 'resume');
  }

  stop() {
    this._assertNotDisposed('stop');
    assertTransition(this._state, LifecycleState.STOPPED, 'stop');
    this._loop.stop();
    this._state = LifecycleState.STOPPED;
    if (this._entities?.state === EntityManagerState.ACTIVE) {
      this._entities.suspend();
    }
    if (this._transforms?.state === TransformManagerState.ACTIVE) {
      this._transforms.suspend();
    }
    if (this._cameras?.state === CameraManagerState.ACTIVE) {
      this._cameras.suspend();
    }
    if (this._assets?.state === AssetManagerState.ACTIVE) {
      this._assets.suspend();
    }
    if (this._physics?.state === PhysicsManagerState.ACTIVE) {
      this._physics.suspend();
    }
    if (this._render?.state === RenderManagerState.ACTIVE) {
      this._render.suspend();
    }
    if (this._events?.state === EventManagerState.ACTIVE) {
      this._events.suspend();
    }
    if (this._scenes?.state === ManagerState.ACTIVE) {
      this._scenes.suspend();
    }
    if (this._input?.state === InputState.ACTIVE) {
      this._input.suspend();
    }
    this._publishLifecycleEvent(LIFECYCLE_EVENT_TYPES.STOP, 'stop');
  }

  dispose() {
    this._assertNotDisposed('dispose');
    this._loop.stop();
    this._publishLifecycleEvent(LIFECYCLE_EVENT_TYPES.DISPOSE, 'dispose');
    if (this._scenes !== null && this._scenes.state !== ManagerState.DISPOSED) {
      this._scenes.dispose();
    }
    if (
      this._entities !== null &&
      this._entities.state !== EntityManagerState.DISPOSED
    ) {
      this._entities.dispose();
    }
    if (
      this._transforms !== null &&
      this._transforms.state !== TransformManagerState.DISPOSED
    ) {
      this._transforms.dispose();
    }
    if (this._cameras !== null && this._cameras.state !== CameraManagerState.DISPOSED) {
      this._cameras.dispose();
    }
    if (this._assets !== null && this._assets.state !== AssetManagerState.DISPOSED) {
      this._assets.dispose();
    }
    if (this._render !== null && this._render.state !== RenderManagerState.DISPOSED) {
      this._render.dispose();
    }
    if (this._physics !== null && this._physics.state !== PhysicsManagerState.DISPOSED) {
      this._physics.dispose();
    }
    if (this._events !== null && this._events.state !== EventManagerState.DISPOSED) {
      this._events.dispose();
    }
    this._visibility.detach();
    this._renderer.dispose();
    if (this._input && this._input.state !== InputState.DISPOSED) {
      this._input.dispose();
    }
    this._state = LifecycleState.DISPOSED;
  }

  attachInput(controller) {
    this._assertNotDisposed('attachInput');
    if (this._state !== LifecycleState.CREATED || this._input !== null) {
      throw new EngineError(
        ERROR_CODES.INVALID_TRANSITION,
        'Input can only be attached once while the engine is CREATED',
        { phase: this._state }
      );
    }
    this._input = controller;
    this._loop.setInput(controller);
    return this;
  }

  attachScenes(manager) {
    this._assertNotDisposed('attachScenes');
    if (this._state !== LifecycleState.CREATED || this._scenes !== null) {
      throw new EngineError(
        ERROR_CODES.INVALID_TRANSITION,
        'Scenes can only be attached once while the engine is CREATED',
        { phase: this._state }
      );
    }
    this._scenes = manager;
    this._loop.setScenes(manager);
    return this;
  }

  attachEntities(manager) {
    this._assertNotDisposed('attachEntities');
    if (this._state !== LifecycleState.CREATED || this._entities !== null) {
      throw new EngineError(
        ERROR_CODES.INVALID_TRANSITION,
        'Entities can only be attached once while the engine is CREATED',
        { phase: this._state }
      );
    }
    this._entities = manager;
    this._wireTransformObserver();
    this._wireCameraObserver();
    return this;
  }

  attachTransforms(manager) {
    this._assertNotDisposed('attachTransforms');
    if (this._state !== LifecycleState.CREATED || this._transforms !== null) {
      throw new EngineError(
        ERROR_CODES.INVALID_TRANSITION,
        'Transforms can only be attached once while the engine is CREATED',
        { phase: this._state }
      );
    }
    this._transforms = manager;
    this._wireTransformObserver();
    return this;
  }

  attachCameras(manager) {
    this._assertNotDisposed('attachCameras');
    if (this._state !== LifecycleState.CREATED || this._cameras !== null) {
      throw new EngineError(
        ERROR_CODES.INVALID_TRANSITION,
        'Cameras can only be attached once while the engine is CREATED',
        { phase: this._state }
      );
    }
    this._cameras = manager;
    this._wireCameraObserver();
    return this;
  }

  attachAssets(manager) {
    this._assertNotDisposed('attachAssets');
    if (this._state !== LifecycleState.CREATED || this._assets !== null) {
      throw new EngineError(
        ERROR_CODES.INVALID_TRANSITION,
        'Assets can only be attached once while the engine is CREATED',
        { phase: this._state }
      );
    }
    this._assets = manager;
    return this;
  }

  attachPhysics(manager) {
    this._assertNotDisposed('attachPhysics');
    if (this._state !== LifecycleState.CREATED || this._physics !== null) {
      throw new EngineError(
        ERROR_CODES.INVALID_TRANSITION,
        'Physics can only be attached once while the engine is CREATED',
        { phase: this._state }
      );
    }
    this._physics = manager;
    this._wirePhysicsEvents();
    return this;
  }

  attachRender(manager) {
    this._assertNotDisposed('attachRender');
    if (this._state !== LifecycleState.CREATED || this._render !== null) {
      throw new EngineError(
        ERROR_CODES.INVALID_TRANSITION,
        'Render can only be attached once while the engine is CREATED',
        { phase: this._state }
      );
    }
    this._render = manager;
    this._loop.setRenderManager(manager);
    this._wireRenderManagers();
    return this;
  }

  attachEvents(manager) {
    this._assertNotDisposed('attachEvents');
    if (this._state !== LifecycleState.CREATED || this._events !== null) {
      throw new EngineError(
        ERROR_CODES.INVALID_TRANSITION,
        'Events can only be attached once while the engine is CREATED',
        { phase: this._state }
      );
    }
    this._events = manager;
    this._wirePhysicsEvents();
    return this;
  }

  attachEvent(manager) {
    return this.attachEvents(manager);
  }

  publishEvent(type, payload) {
    if (this._events === null) {
      return null;
    }
    return this._events.publish(type, payload);
  }

  resize(width, height) {
    this._assertNotDisposed('resize');
    if (!Number.isFinite(width) || width <= 0) {
      throw new RenderError(
        RENDER_ERROR_CODES.INVALID_RESIZE_VALUE,
        'width must be a finite number greater than zero',
        { phase: 'resize', field: 'width', details: { width } }
      );
    }
    if (!Number.isFinite(height) || height <= 0) {
      throw new RenderError(
        RENDER_ERROR_CODES.INVALID_RESIZE_VALUE,
        'height must be a finite number greater than zero',
        { phase: 'resize', field: 'height', details: { height } }
      );
    }
    this._renderer.resize(width, height);
    this.config = Object.freeze({ ...this.config, width, height });
  }

  setUpdateHook(hook) {
    this._assertNotDisposed('setUpdateHook');
    this._loop.setHooks(hook, this._renderHook);
    this._updateHook = hook;
  }

  setRenderHook(hook) {
    this._assertNotDisposed('setRenderHook');
    this._loop.setHooks(this._updateHook, hook);
    this._renderHook = hook;
  }

  get state() {
    return this._state;
  }

  get input() {
    return this._input;
  }

  get scenes() {
    return this._scenes;
  }

  get entities() {
    return this._entities;
  }

  get transforms() {
    return this._transforms;
  }

  get cameras() {
    return this._cameras;
  }

  get assets() {
    return this._assets;
  }

  get physics() {
    return this._physics;
  }

  get render() {
    return this._render;
  }

  get events() {
    return this._events;
  }

  get info() {
    return this._diagnostics.snapshot(this._state);
  }

  get lastError() {
    return this._lastError;
  }

  get diagnosticsNotices() {
    return this._diagnosticsNotices;
  }

  _wireTransformObserver() {
    if (this._entities !== null && this._transforms !== null) {
      this._entities.attachTransformObserver(this._transforms);
      this._transforms._entityObserver = this._entities;
    }
  }

  _wireCameraObserver() {
    if (this._entities !== null && this._cameras !== null) {
      this._entities.attachCameraObserver(this._cameras);
      this._cameras._entityObserver = this._entities;
    }
  }

  _wireRenderManagers() {
    if (this._render !== null) {
      if (typeof this._render.setCameraManager === 'function') {
        this._render.setCameraManager(this._cameras);
      }
      if (typeof this._render.setAssetManager === 'function') {
        this._render.setAssetManager(this._assets);
      }
    }
  }

  _wirePhysicsEvents() {
    if (this._physics !== null && typeof this._physics.setEventTarget === 'function') {
      this._physics.setEventTarget(this._events ?? null);
    }
  }

  _assertNotDisposed(operation) {
    if (this._state === LifecycleState.DISPOSED) {
      throw new EngineError(
        ERROR_CODES.DISPOSED,
        `Cannot ${operation} a disposed Engine`,
        { phase: operation }
      );
    }
  }

  _handleHidden() {
    if (this._state !== LifecycleState.RUNNING) {
      return false;
    }
    this.pause();
    return true;
  }

  _handleVisible() {
    if (this._state === LifecycleState.PAUSED) {
      this.resume();
    }
  }

  _publishLifecycleEvent(type, phase) {
    if (this._events === null) {
      return;
    }
    if (this._events.state === EventManagerState.DISPOSED) {
      return;
    }
    try {
      this._events.publish(type, { sequence: ++this._lifecycleEventSequence, phase });
    } catch {
      // Lifecycle publication must not break engine transitions.
    }
  }

  _handleRuntimeError(error) {
    this._lastError = error;
    throw error;
  }
}
