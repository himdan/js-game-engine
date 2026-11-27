/** Builds the frozen, observational diagnostics snapshots defined by the contract. */
export class SceneDiagnostics {
  static transition(input) {
    const order = (input.order ?? []).map((entry) =>
      Object.freeze({ notification: entry.notification, scene: entry.scene })
    );
    return Object.freeze({
      sequence: input.sequence,
      from: input.from ?? null,
      to: input.to,
      order: Object.freeze(order),
      outcome: input.outcome,
      code: input.code ?? null,
      phase: input.phase ?? null,
      field: input.field ?? null,
      restored: input.restored ?? null
    });
  }

  static failure(input) {
    return Object.freeze({
      code: input.code,
      message: input.message,
      phase: input.phase,
      field: input.field,
      notification: input.notification,
      frameNumber: input.frameNumber ?? null
    });
  }

  static snapshot(input) {
    const lastTransition = input.lastTransition
      ? SceneDiagnostics.transition(input.lastTransition)
      : null;
    const lastNotificationFailure = input.lastNotificationFailure
      ? SceneDiagnostics.failure(input.lastNotificationFailure)
      : null;
    return Object.freeze({
      state: input.state,
      sceneNames: Object.freeze([...(input.sceneNames ?? [])]),
      activeScene: input.activeScene ?? null,
      lastTransition,
      lastNotificationFailure
    });
  }
}
