/** Builds the frozen, observational transform diagnostics snapshots defined by the contract. */
export class TransformDiagnostics {
  static operation(input) {
    return Object.freeze({
      sequence: input.sequence,
      operation: input.operation,
      entityId: input.entityId ?? null,
      parentId: input.parentId ?? null,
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
      entityId: input.entityId ?? null,
      parentId: input.parentId ?? null
    });
  }

  static relationship(input) {
    return Object.freeze({
      entityId: input.entityId,
      parentId: input.parentId ?? null,
      children: Object.freeze([...(input.children ?? [])])
    });
  }

  static snapshot(input) {
    const lastOperation = input.lastOperation
      ? TransformDiagnostics.operation(input.lastOperation)
      : null;
    const lastFailure = input.lastFailure
      ? TransformDiagnostics.failure(input.lastFailure)
      : null;
    return Object.freeze({
      state: input.state,
      transformCount: input.transformCount,
      transformIds: Object.freeze([...(input.transformIds ?? [])]),
      rootIds: Object.freeze([...(input.rootIds ?? [])]),
      relationships: Object.freeze(
        (input.relationships ?? []).map((entry) => TransformDiagnostics.relationship(entry))
      ),
      lastOperation,
      lastFailure
    });
  }

  /** Builds a snapshot from a manager's private observational fields without mutating them. */
  static fromManager(manager) {
    const transforms = [...manager._registry.values()].sort(
      (left, right) => left._registrationOrder - right._registrationOrder
    );
    const ids = transforms.map((transform) => transform.id);
    const rootIds = transforms
      .filter((transform) => transform._parentId === null)
      .map((transform) => transform.id);
    const relationships = transforms.map((transform) => ({
      entityId: transform.id,
      parentId: transform._parentId,
      children: transforms
        .filter((candidate) => candidate._parentId === transform.id)
        .map((candidate) => candidate.id)
    }));

    return TransformDiagnostics.snapshot({
      state: manager._state,
      transformCount: transforms.length,
      transformIds: ids,
      rootIds,
      relationships,
      lastOperation: manager._lastOperation,
      lastFailure: manager._lastFailure
    });
  }
}
