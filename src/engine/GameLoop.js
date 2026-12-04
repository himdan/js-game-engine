import { EngineError, ERROR_CODES } from '../errors/EngineError.js';

export class GameLoop {
  constructor({ scheduler, time, renderer, backgroundColor, onError }) {
    this._scheduler = scheduler;
    this._time = time;
    this._renderer = renderer;
    this._backgroundColor = backgroundColor;
    this._onError = onError;
    this._input = null;
    this._scenes = null;
    this._renderManager = null;
    this._update = null;
    this._render = null;
    this._handle = null;
    this._scheduled = false;
    this._running = false;
    this._tick = this._tick.bind(this);
  }

  setHooks(update, render) {
    this._update = typeof update === 'function' ? update : null;
    this._render = typeof render === 'function' ? render : null;
  }

  setInput(controller) {
    this._input = controller ?? null;
  }

  setScenes(manager) {
    this._scenes = manager ?? null;
  }

  setRenderManager(manager) {
    this._renderManager = manager ?? null;
  }

  start() {
    if (this._running || this._scheduled) {
      return;
    }
    this._running = true;
    this._schedule();
  }

  stop() {
    this._running = false;
    if (this._handle !== null) {
      this._scheduler.cancelAnimationFrame(this._handle);
    }
    this._handle = null;
    this._scheduled = false;
  }

  _schedule() {
    if (!this._running || this._scheduled) {
      return;
    }
    this._scheduled = true;
    this._handle = this._scheduler.requestAnimationFrame(this._tick);
  }

  _tick(timestamp) {
    this._scheduled = false;
    this._handle = null;
    if (!this._running) {
      return;
    }

    let phase = 'input';
    try {
      this._input?.beginCycle();
      phase = 'timing';
      const record = this._time.tick(timestamp);
      phase = 'update';
      this._update?.(record);
      this._scenes?.update(record);
      phase = 'render';
      this._renderer.beginFrame(this._backgroundColor);
      this._scenes?.render();
      this._renderManager?.renderFrame(this._renderer);
      this._render?.(record);
      this._renderer.endFrame();
      this._schedule();
    } catch (error) {
      this.stop();
      const wrapped =
        error instanceof EngineError && error.code === ERROR_CODES.RUNTIME_FAILURE
          ? error
          : new EngineError(
              ERROR_CODES.RUNTIME_FAILURE,
              `Runtime failure during ${phase}`,
              {
                phase,
                details: { message: error?.message ?? String(error) }
              }
            );
      this._onError?.(wrapped);
    }
  }

  get isScheduled() {
    return this._scheduled;
  }

  get pendingHandle() {
    return this._handle;
  }
}
