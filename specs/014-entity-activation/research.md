# Research: Entity Activation

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## R-001: Flag, not removal

**Decision**: Store `active` as a boolean flag on the existing entity record; do not remove or reinsert entities from/to the scene registry on activation changes.
**Rationale**: Preserves ids, components, transforms, and parent-child links across transitions; avoids invalidating 004 handles.
**Alternatives considered**: Remove/reinsert was rejected because it would break stable identities and scene ordering.

## R-002: API shape

**Decision**: Add `EntityManager.setActive(id, active)` and `isActive(id)`; entity snapshots gain a frozen `active` field.
**Rationale**: Explicit methods avoid ambiguous overloaded APIs and match the requested contract.
**Alternatives considered**: A generic `setProperty` command was rejected for weak typing and validation ambiguity.

## R-003: Strict boolean validation

**Decision**: `setActive` accepts only strict booleans; non-booleans reject atomically with `INVALID_ACTIVE_VALUE`.
**Rationale**: Prevents truthy/falsy coercion bugs in gameplay logic.
**Alternatives considered**: Coercion was rejected as implicit and hard to test.

## R-004: Independence in hierarchy

**Decision**: No implicit parent-to-child propagation of active state.
**Rationale**: 004 parent-child links are transform-focused; changing their semantics would risk regressions.
**Alternatives considered**: Cascading activation was deferred to a future explicit hierarchical feature.

## R-005: Lifecycle mapping

**Decision**: Scene suspend/resume and engine pause/resume do not alter `active`; destruction retires activation access; disposal is terminal.
**Rationale**: Activation is caller-owned gameplay state, not engine state.
**Alternatives considered**: Resetting active state on scene resume was rejected because it silently changes gameplay behavior.

## R-006: Errors and diagnostics

**Decision**: `EntityError` with frozen `code`, `details`, `phase`, `field`; diagnostics include state, active/inactive counts (live entities), `lastOperation`, `lastFailure`.
**Rationale**: Consistent with 010/012 patterns and SC-002.
**Alternatives considered**: Throwing plain `Error` was rejected for lack of stable codes.

## R-007: Test strategy

**Decision**: Unit tests for validation, snapshots, idempotence, and errors; integration tests for scene/engine lifecycle and 004 compatibility; soak for observational reads.
**Rationale**: Deterministic Docker validation without browser dependencies.
