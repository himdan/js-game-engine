/** Samples entity diagnostics at injected checkpoints without mutating the manager. */
export class FakeEntityObserver {
  constructor() {
    this._samples = [];
  }

  sample(manager, label) {
    const snapshot = manager.diagnostics;
    this._samples.push(
      Object.freeze({
        label,
        state: snapshot.state,
        entityCount: snapshot.entityCount,
        entityIds: snapshot.entityIds,
        componentCount: snapshot.componentCount,
        lastOperation: snapshot.lastOperation
          ? Object.freeze({ ...snapshot.lastOperation })
          : null
      })
    );
    return this;
  }

  get records() {
    return Object.freeze(this._samples.slice());
  }
}
