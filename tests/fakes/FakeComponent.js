/** Deterministic developer component value with injected sequence and release failures. */
export class FakeComponent {
  constructor(name, options = {}) {
    this.name = name;
    this._log = options.log ?? [];
    this._sequence = options.sequence ?? { value: 0 };
    this._calls = [];
    this._failure = null;
  }

  _record(action, context = {}) {
    const entry = Object.freeze({
      sequence: (this._sequence.value += 1),
      action,
      value: this.name,
      reason: context.reason ?? null,
      entityId: context.entityId ?? null,
      componentName: context.componentName ?? null
    });
    this._calls.push(entry);
    this._log.push(entry);
    return entry;
  }

  attach(entityId, componentName) {
    this._record('attach', { entityId, componentName });
    return this;
  }

  release(context = {}) {
    this._record('release', context);
    const failure = this._failure;
    if (failure !== null) {
      if (failure.once) {
        this._failure = null;
      }
      throw failure.error;
    }
    return this;
  }

  dispose(context = {}) {
    this._record('dispose', context);
    return this;
  }

  failRelease(error, options = {}) {
    this._failure = { error, once: options.once ?? true };
    return this;
  }

  get calls() {
    return Object.freeze(this._calls.slice());
  }
}
