const DEFAULT_CAPABILITIES = ['event-source', 'keyboard', 'pointer', 'touch'];

/** Deterministic event source: buffered events are delivered in ascending sequence order. */
export class FakeEventSource {
  constructor(options = {}) {
    this.capabilities = new Set(options.capabilities ?? DEFAULT_CAPABILITIES);
    this._events = [];
    this._listeners = new Set();
    this._sequence = 0;
  }

  _sequenceFor(options = {}) {
    this._sequence += 1;
    return options.sequence ?? this._sequence;
  }

  emitPress(control, options = {}) {
    this._events.push({
      kind: 'press',
      control,
      sequence: this._sequenceFor(options),
      position: options.position,
      timestamp: options.timestamp
    });
    return this;
  }

  emitRelease(control, options = {}) {
    this._events.push({
      kind: 'release',
      control,
      sequence: this._sequenceFor(options),
      position: options.position,
      timestamp: options.timestamp
    });
    return this;
  }

  emitMove(position, options = {}) {
    this._events.push({
      kind: 'move',
      control: options.control ?? 'pointer',
      position,
      sequence: this._sequenceFor(options),
      timestamp: options.timestamp
    });
    return this;
  }

  emitInterruption(reason, options = {}) {
    this._events.push({
      kind: 'interrupt',
      reason,
      control: options.control,
      position: options.position,
      sequence: this._sequenceFor(options),
      timestamp: options.timestamp
    });
    return this;
  }

  addEventListener(listener) {
    this._listeners.add(listener);
    return this;
  }

  removeEventListener(listener) {
    this._listeners.delete(listener);
    return this;
  }

  get listenerCount() {
    return this._listeners.size;
  }

  clear() {
    this._events.length = 0;
    return this;
  }

  flush() {
    const ordered = this._events
      .slice()
      .sort((a, b) => a.sequence - b.sequence)
      .map((event, index) => ({ event, index }));
    this._events.length = 0;
    for (const { event } of ordered) {
      for (const listener of [...this._listeners]) {
        listener(event);
      }
    }
    return this;
  }
}
