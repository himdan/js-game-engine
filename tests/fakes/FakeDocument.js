export class FakeDocument {
  constructor(options = {}) {
    this.hidden = options.hidden ?? false;
    this.visibilityState = options.visibilityState ?? 'visible';
    this.elements = options.elements ?? new Map();
    this._listeners = new Map();
  }

  addEventListener(type, listener) {
    const listeners = this._listeners.get(type) ?? new Set();
    listeners.add(listener);
    this._listeners.set(type, listeners);
  }

  removeEventListener(type, listener) {
    this._listeners.get(type)?.delete(listener);
  }

  emit(type) {
    for (const listener of this._listeners.get(type) ?? []) {
      listener();
    }
  }

  querySelector(selector) {
    return this.elements.get(selector) ?? null;
  }

  setVisibility(hidden) {
    this.hidden = hidden;
    this.visibilityState = hidden ? 'hidden' : 'visible';
    this.emit('visibilitychange');
  }

  get listenerCount() {
    let count = 0;
    for (const listeners of this._listeners.values()) {
      count += listeners.size;
    }
    return count;
  }
}
