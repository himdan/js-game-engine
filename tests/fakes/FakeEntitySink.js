function invalidTransition(message) {
  const error = new Error(message);
  error.code = 'INVALID_TRANSITION';
  return error;
}

/** Test-side entity source and sink with deterministic identities and diagnostic samples. */
export class FakeEntitySink {
  constructor(options = {}) {
    this._nextId = 0;
    this._live = new Set();
    this._observer = null;
    this._samples = [];
    this._disposed = false;
  }

  attachTransformObserver(observer) {
    if (
      observer === null ||
      typeof observer !== 'object' ||
      typeof observer.onEntityDestroyed !== 'function' ||
      typeof observer.onEntityManagerDisposed !== 'function'
    ) {
      throw invalidTransition('Invalid transform observer');
    }
    if (this._observer !== null && this._observer !== observer) {
      throw invalidTransition('A different transform observer is already attached');
    }
    this._observer = observer;
    return this;
  }

  create() {
    const id = `e${(this._nextId += 1)}`;
    this._live.add(id);
    return id;
  }

  destroy(entityId) {
    this._live.delete(entityId);
    this._observer?.onEntityDestroyed(entityId);
    return this;
  }

  dispose() {
    if (this._disposed) {
      return this;
    }
    this._disposed = true;
    this._observer?.onEntityManagerDisposed();
    this._live.clear();
    return this;
  }

  sample(label, manager) {
    const snapshot = manager.diagnostics;
    this._samples.push(
      Object.freeze({
        label,
        state: snapshot.state,
        transformIds: Object.freeze([...snapshot.transformIds]),
        rootIds: Object.freeze([...snapshot.rootIds]),
        operation: snapshot.lastOperation
          ? Object.freeze({ ...snapshot.lastOperation })
          : null,
        failure: snapshot.lastFailure ? Object.freeze({ ...snapshot.lastFailure }) : null
      })
    );
    return this;
  }

  get samples() {
    return Object.freeze(this._samples.slice());
  }
}
