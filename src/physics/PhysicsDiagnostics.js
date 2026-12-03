/** Builds the frozen, observational physics diagnostics snapshots defined by the contract. */
export class PhysicsDiagnostics {
  static operation(input) {
    return Object.freeze({
      sequence: input.sequence,
      operation: input.operation,
      colliderId: input.colliderId ?? null,
      outcome: input.outcome,
      code: input.code ?? null,
      phase: input.phase ?? null,
      field: input.field ?? null
    });
  }

  static failure(input) {
    return Object.freeze({
      code: input.code,
      message: input.message,
      phase: input.phase,
      field: input.field ?? null,
      colliderId: input.colliderId ?? null
    });
  }

  static pair(pair) {
    return Object.freeze({ firstId: pair.firstId, secondId: pair.secondId });
  }

  static observation(input) {
    return Object.freeze({
      step: input.step,
      currentPairs: Object.freeze((input.currentPairs ?? []).map(PhysicsDiagnostics.pair)),
      enteredPairs: Object.freeze((input.enteredPairs ?? []).map(PhysicsDiagnostics.pair)),
      exitedPairs: Object.freeze((input.exitedPairs ?? []).map(PhysicsDiagnostics.pair)),
      currentCount: input.currentCount ?? (input.currentPairs?.length ?? 0),
      enteredCount: input.enteredCount ?? (input.enteredPairs?.length ?? 0),
      exitedCount: input.exitedCount ?? (input.exitedPairs?.length ?? 0)
    });
  }

  static snapshot(input) {
    const lastOperation = input.lastOperation
      ? PhysicsDiagnostics.operation({ ...input.lastOperation })
      : null;
    const lastFailure = input.lastFailure
      ? PhysicsDiagnostics.failure({ ...input.lastFailure })
      : null;
    return Object.freeze({
      state: input.state,
      colliderCount: input.colliderCount,
      colliderIds: Object.freeze([...(input.colliderIds ?? [])]),
      stepCount: input.stepCount,
      currentPairCount: input.currentPairCount,
      enteredPairCount: input.enteredPairCount,
      exitedPairCount: input.exitedPairCount,
      lastOperation,
      lastFailure
    });
  }

  static fromManager(manager) {
    const observation = manager._observation();
    return PhysicsDiagnostics.snapshot({
      state: manager.state,
      colliderCount: manager._registry.size,
      colliderIds: [...manager._registry.keys()],
      stepCount: manager._stepCount,
      currentPairCount: observation.currentCount,
      enteredPairCount: observation.enteredCount,
      exitedPairCount: observation.exitedCount,
      lastOperation: manager._lastOperation,
      lastFailure: manager._lastFailure
    });
  }
}
