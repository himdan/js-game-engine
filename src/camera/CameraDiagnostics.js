/** Builds the frozen, observational camera diagnostics snapshots defined by the contract. */
export class CameraDiagnostics {
  static operation(input) {
    return Object.freeze({
      sequence: input.sequence,
      operation: input.operation,
      cameraId: input.cameraId ?? null,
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
      field: input.field,
      cameraId: input.cameraId ?? null
    });
  }

  static snapshot(input) {
    const lastOperation = input.lastOperation
      ? CameraDiagnostics.operation({ ...input.lastOperation })
      : null;
    const lastFailure = input.lastFailure
      ? CameraDiagnostics.failure({ ...input.lastFailure })
      : null;
    return Object.freeze({
      state: input.state,
      cameraCount: input.cameraCount,
      cameraIds: Object.freeze([...(input.cameraIds ?? [])]),
      activeCameraId: input.activeCameraId ?? null,
      lastOperation,
      lastFailure
    });
  }

  static fromManager(manager) {
    return CameraDiagnostics.snapshot({
      state: manager.state,
      cameraCount: manager._registry.size,
      cameraIds: [...manager._registry.keys()],
      activeCameraId: manager._activeCameraId,
      lastOperation: manager._lastOperation,
      lastFailure: manager._lastFailure
    });
  }
}
