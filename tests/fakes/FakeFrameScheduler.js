export class FakeFrameScheduler {
  constructor() {
    this._callbacks = new Map();
    this._nextId = 1;
    this.requestCount = 0;
    this.cancelCount = 0;
  }

  requestAnimationFrame(callback) {
    const id = this._nextId++;
    this._callbacks.set(id, callback);
    this.requestCount += 1;
    return id;
  }

  cancelAnimationFrame(id) {
    if (this._callbacks.delete(id)) {
      this.cancelCount += 1;
    }
  }

  flush(timestamp) {
    if (this._callbacks.size === 0) {
      throw new Error('No frame is scheduled');
    }
    const [id, callback] = this._callbacks.entries().next().value;
    this._callbacks.delete(id);
    callback(timestamp);
  }

  get pendingCount() {
    return this._callbacks.size;
  }
}
