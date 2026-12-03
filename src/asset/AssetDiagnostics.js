/** Builds the frozen, observational asset diagnostics snapshots defined by the contract. */
export class AssetDiagnostics {
  static operation(input) {
    return Object.freeze({
      sequence: input.sequence,
      operation: input.operation,
      assetId: input.assetId ?? null,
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
      assetId: input.assetId ?? null
    });
  }

  static snapshot(input) {
    const lastOperation = input.lastOperation
      ? AssetDiagnostics.operation({ ...input.lastOperation })
      : null;
    const lastFailure = input.lastFailure
      ? AssetDiagnostics.failure({ ...input.lastFailure })
      : null;
    return Object.freeze({
      state: input.state,
      assetCount: input.assetCount,
      assetIds: Object.freeze([...(input.assetIds ?? [])]),
      lastOperation,
      lastFailure
    });
  }

  static fromManager(manager) {
    return AssetDiagnostics.snapshot({
      state: manager.state,
      assetCount: manager._registry.size,
      assetIds: [...manager._registry.keys()],
      lastOperation: manager._lastOperation,
      lastFailure: manager._lastFailure
    });
  }
}
