export class RenderDiagnostics {
  static operation(input) {
    return Object.freeze({
      sequence: input.sequence,
      operation: input.operation,
      targetId: input.targetId ?? null,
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
      targetId: input.targetId ?? null
    });
  }

  static snapshot(input) {
    const lastOperation = input.lastOperation
      ? RenderDiagnostics.operation({ ...input.lastOperation })
      : null;
    const lastFailure = input.lastFailure
      ? RenderDiagnostics.failure({ ...input.lastFailure })
      : null;
    return Object.freeze({
      state: input.state,
      renderableCount: input.renderableCount,
      renderableIds: Object.freeze([...(input.renderableIds ?? [])]),
      drawnLastFrame: input.drawnLastFrame,
      skippedLastFrame: input.skippedLastFrame,
      lastOperation,
      lastFailure
    });
  }

  static fromManager(manager) {
    return RenderDiagnostics.snapshot({
      state: manager.state,
      renderableCount: manager._registry.size,
      renderableIds: [...manager._registry.keys()],
      drawnLastFrame: manager._drawnLastFrame,
      skippedLastFrame: manager._skippedLastFrame,
      lastOperation: manager._lastOperation,
      lastFailure: manager._lastFailure
    });
  }
}
