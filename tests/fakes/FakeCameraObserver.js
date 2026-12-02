/** Deterministic camera observer used to verify EntityManager notification wiring. */
export class FakeCameraObserver {
  constructor(options = {}) {
    this._sequence = options.sequence ?? options.startSequence ?? 1;
    this._records = [];
  }

  onEntityDestroyed(entityId) {
    this._records.push(
      Object.freeze({
        sequence: this._sequence++,
        action: 'destroy',
        entityId
      })
    );
  }

  onEntityManagerDisposed() {
    this._records.push(
      Object.freeze({
        sequence: this._sequence++,
        action: 'dispose'
      })
    );
  }

  get calls() {
    return Object.freeze(this._records.slice());
  }
}
