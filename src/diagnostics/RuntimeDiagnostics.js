export class RuntimeDiagnostics {
  constructor(time, config) {
    this._time = time;
    this._config = config;
    this._cache = null;
    this._cachedFrame = -1;
    this._cachedState = null;
  }

  snapshot(state) {
    const record = this._time.getSnapshot();
    if (this._cache && this._cachedFrame === record.frameNumber && this._cachedState === state) {
      return this._cache;
    }

    this._cache = Object.freeze({
      state,
      frameNumber: record.frameNumber,
      deltaTime: record.deltaTime,
      elapsedRuntime: record.elapsedRuntime,
      fps: record.fps,
      targetFPS: this._config.targetFPS,
      canvasWidth: this._config.width,
      canvasHeight: this._config.height
    });
    this._cachedFrame = record.frameNumber;
    this._cachedState = state;
    return this._cache;
  }
}
