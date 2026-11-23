import { Clock } from './Clock.js';

export const MAX_DELTA_SECONDS = 0.25;

export class TimeService {
  constructor(clock = new Clock(), maxDeltaSeconds = MAX_DELTA_SECONDS) {
    this._clock = clock;
    this._maxDelta = maxDeltaSeconds;
    this._reference = null;
    this._firstFrame = true;
    this.record = {
      timestamp: 0,
      deltaTime: 0,
      elapsedRuntime: 0,
      frameNumber: 0,
      fps: 0
    };
  }

  reset(timestamp = this._clock.now()) {
    this._reference = timestamp;
    this._firstFrame = true;
    this.record.timestamp = timestamp;
    this.record.deltaTime = 0;
    this.record.fps = 0;
  }

  tick(timestamp) {
    if (this._firstFrame) {
      this._reference = timestamp;
      this._firstFrame = false;
      this.record.deltaTime = 0;
    } else {
      let delta = (timestamp - this._reference) / 1000;
      if (!Number.isFinite(delta) || delta < 0) {
        delta = 0;
      } else if (delta > this._maxDelta) {
        delta = this._maxDelta;
      }
      this.record.deltaTime = delta;
    }

    this._reference = timestamp;
    this.record.timestamp = timestamp;
    this.record.elapsedRuntime += this.record.deltaTime;
    this.record.frameNumber += 1;
    this.record.fps = this.record.deltaTime > 0 ? 1 / this.record.deltaTime : 0;
    return this.record;
  }

  getSnapshot() {
    return this.record;
  }
}
