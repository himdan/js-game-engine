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
    this._cameraObserver = null;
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

  attachCameraObserver(observer) {
    if (
      observer === null ||
      typeof observer !== 'object' ||
      typeof observer.onEntityDestroyed !== 'function' ||
      typeof observer.onEntityManagerDisposed !== 'function'
    ) {
      throw invalidTransition('Invalid camera observer');
    }
    if (this._cameraObserver !== null && this._cameraObserver !== observer) {
      throw invalidTransition('A different camera observer is already attached');
    }
    this._cameraObserver = observer;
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
    this._cameraObserver?.onEntityDestroyed(entityId);
    return this;
  }

  dispose() {
    if (this._disposed) {
      return this;
    }
    this._disposed = true;
    this._live.clear();
    this._observer?.onEntityManagerDisposed();
    this._cameraObserver?.onEntityManagerDisposed();
    return this;
  }

  sample(label, manager) {
    const snapshot = manager.diagnostics;
    const sample = {
      label,
      state: snapshot.state
    };
    if (Array.isArray(snapshot.transformIds)) {
      sample.transformIds = Object.freeze([...snapshot.transformIds]);
      sample.rootIds = Object.freeze([...snapshot.rootIds]);
    }
    if (Array.isArray(snapshot.cameraIds)) {
      sample.cameraIds = Object.freeze([...snapshot.cameraIds]);
      sample.activeCameraId = snapshot.activeCameraId;
    }
    sample.operation = snapshot.lastOperation
      ? Object.freeze({ ...snapshot.lastOperation })
      : null;
    sample.failure = snapshot.lastFailure ? Object.freeze({ ...snapshot.lastFailure }) : null;
    this._samples.push(Object.freeze(sample));
    return this;
  }

  get samples() {
    return Object.freeze(this._samples.slice());
  }
}
