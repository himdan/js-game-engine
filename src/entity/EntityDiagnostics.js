/** Builds the frozen, observational diagnostics snapshots defined by the contract. */
export class EntityDiagnostics {
  static operation(input) {
    return Object.freeze({
      sequence: input.sequence,
      operation: input.operation,
      entityId: input.entityId ?? null,
      componentName: input.componentName ?? null,
      outcome: input.outcome,
      code: input.code ?? null,
      phase: input.phase ?? null,
      field: input.field ?? null
    });
  }

  static releaseFailure(input) {
    return Object.freeze({
      code: input.code,
      message: input.message,
      phase: input.phase,
      entityId: input.entityId,
      componentName: input.componentName,
      notification: input.notification
    });
  }

  static snapshot(input) {
    const lastOperation = input.lastOperation
      ? EntityDiagnostics.operation(input.lastOperation)
      : null;
    const lastReleaseFailure = input.lastReleaseFailure
      ? EntityDiagnostics.releaseFailure(input.lastReleaseFailure)
      : null;
    return Object.freeze({
      state: input.state,
      entityCount: input.entityCount,
      entityIds: Object.freeze([...(input.entityIds ?? [])]),
      componentCount: input.componentCount,
      lastOperation,
      lastReleaseFailure
    });
  }
}
