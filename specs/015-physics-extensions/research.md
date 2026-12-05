# Research: Physics Extensions

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## R-001: Integration rule

**Decision**: Use semi-implicit Euler: `velocity += (bodyAcceleration + gravity * gravityScale) * delta`; `velocity *= max(0, 1 - friction * delta)`; `position += velocity * delta`.
**Rationale**: Deterministic, stable for small deltas, and additive over existing 008/009 step behavior.
**Alternatives considered**: Explicit Euler and RK4 were rejected as either less stable or unnecessary complexity.

## R-002: Defaults and compatibility

**Decision**: Default acceleration `0`, gravity `0`, gravityScale `1`, friction `0`, layer `0`, mask all bits, trigger `false`.
**Rationale**: Existing bodies behave exactly as 008/009 when no new configuration is supplied.
**Alternatives considered**: Nonzero default gravity was rejected as a breaking gameplay change.

## R-003: Point collision boundary

**Decision**: Boundary-inclusive containment for rectangles and circles; point queries are read-only.
**Rationale**: Predictable and easy to test at edge cases.
**Alternatives considered**: Exclusive edges were rejected because they cause missed hits on common grid layouts.

## R-004: Layer filtering

**Decision**: Non-negative integer layer and bitmask mask; pair is eligible when `(maskA & (1 << layerB))` and `(maskB & (1 << layerA))` are both non-zero.
**Rationale**: Symmetric, deterministic filtering covers common collision matrix needs.
**Alternatives considered**: One-way filtering was rejected as ambiguous for mutual collision checks.

## R-005: Trigger behavior

**Decision**: Triggers produce collision observations/events but never apply response; trigger-vs-trigger and trigger-vs-solid pairs are reported.
**Rationale**: Matches gameplay sensor semantics and 008/009 observation contracts.
**Alternatives considered**: Special response callbacks were rejected because 012 provides events.

## R-006: Event integration

**Decision**: Publish frozen `physics:collision` and `physics:trigger` events through `engine.events` when a 012 manager is attached; payload contains ordered pair ids, overlap kind, and trigger flags.
**Rationale**: Reuses the centralized queue and avoids a second event channel.
**Alternatives considered**: Direct callbacks were rejected to preserve 012's no-observer rule.

## R-007: Error/diagnostics model

**Decision**: `PhysicsError` with frozen stable fields; diagnostics include state, body count, last step delta, observation/event counts, `lastOperation`, `lastFailure`.
**Rationale**: Consistent with 010/012 patterns and SC-006.
**Alternatives considered**: Silent coercion of invalid config was rejected as untestable.

## R-008: Test strategy

**Decision**: Unit tests for integration formulas, point boundaries, masks, triggers, and errors; integration tests for 012 event flow and 008/009 compatibility; soak for determinism and freeze.
**Rationale**: Deterministic Docker validation without browser dependencies.
