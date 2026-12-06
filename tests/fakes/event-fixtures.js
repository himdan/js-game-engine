export function makeEventPayload(extra = {}) {
  return { value: 1, nested: { ok: true }, ...extra };
}

export class FakeEventManager {
  constructor() {
    this.calls = [];
    this.state = 'DETACHED';
    this.disposed = false;
  }
  attach() { this.calls.push(['attach']); this.state = 'ACTIVE'; return this; }
  suspend() { this.calls.push(['suspend']); this.state = 'SUSPENDED'; return this; }
  resume() { this.calls.push(['resume']); this.state = 'ACTIVE'; return this; }
  dispose() { this.calls.push(['dispose']); this.state = 'DISPOSED'; this.disposed = true; return this; }
  publish(type, payload) { this.calls.push(['publish', type, payload]); return Object.freeze({ sequence: this.calls.length, type, payload: Object.freeze({ ...payload }), stage: 'event' }); }
  snapshot() { this.calls.push(['snapshot']); return Object.freeze([]); }
  drain() { this.calls.push(['drain']); return Object.freeze([]); }
  clear() { this.calls.push(['clear']); return null; }
  get diagnostics() { return Object.freeze({ state: this.state, size: 0, capacity: 0, publishedCount: 0, drainedCount: 0, lastOperation: null, lastFailure: null }); }
}
