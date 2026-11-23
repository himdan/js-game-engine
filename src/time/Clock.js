export class Clock {
  constructor(nowFn) {
    this._now = nowFn ?? (() => globalThis.performance.now());
  }

  now() {
    return this._now();
  }
}
