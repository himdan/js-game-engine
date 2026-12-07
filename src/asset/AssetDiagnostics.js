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

  // 016 loader diagnostics (additive, separate shape)
  static loaderOperation(input) {
    return Object.freeze({
      sequence: input.sequence,
      operation: input.operation,
      key: input.key ?? null,
      outcome: input.outcome,
      code: input.code ?? null,
      phase: input.phase ?? null,
      field: input.field ?? null
    });
  }

  static loaderFailure(input) {
    return Object.freeze({
      code: input.code,
      message: input.message,
      phase: input.phase,
      field: input.field ?? null,
      key: input.key ?? null
    });
  }

  static loaderSnapshot(input) {
    const lastOperation = input.lastOperation ? AssetDiagnostics.loaderOperation({ ...input.lastOperation }) : null;
    const lastFailure = input.lastFailure ? AssetDiagnostics.loaderFailure({ ...input.lastFailure }) : null;
    const progress = input.progressSummary ?? { queued: 0, inFlight: 0, loaded: 0, failed: 0 };
    return Object.freeze({
      state: input.state,
      adapterKinds: Object.freeze([...(input.adapterKinds ?? [])]),
      cacheSize: input.cacheSize ?? 0,
      progressSummary: Object.freeze({
        queued: progress.queued ?? 0,
        inFlight: progress.inFlight ?? 0,
        loaded: progress.loaded ?? 0,
        failed: progress.failed ?? 0
      }),
      lastOperation,
      lastFailure
    });
  }
}
