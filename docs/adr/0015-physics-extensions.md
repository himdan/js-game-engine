# ADR 0015: Physics Extensions

## Status
Accepted

## Context
Roadmap feature 015 extends the existing 008/009 physics system with acceleration, gravity, friction, point queries, collision layers/masks, triggers, and optional 012 event publication. The extension must preserve 008/009 contracts, keep `step(delta)` as the only simulation authority, and avoid polygon collision, spatial partitioning/broad-phase optimization, and continuous collision detection.

## Decision
- Extend `PhysicsManager`/validation/math/diagnostics additively; no new runtime dependencies.
- Body config gains `accelerationX/Y` (or vector), `gravityScale`, `friction`, `layer`, `mask`, `trigger`; defaults preserve 008/009 behavior.
- Integration order per step for non-static enabled bodies: apply effective acceleration (`acceleration + gravity * gravityScale`), apply friction damping `max(0, 1 - friction * delta)`, then integrate position by velocity.
- `queryPoint(x, y)` returns a frozen `{ point, matches }` with inclusive boundary checks and ascending collider IDs.
- Layer filtering is symmetric: a pair is eligible only when both masks include the other's layer bit. Default layer/mask allow all existing collisions.
- Trigger colliders participate in overlap observation and optional events but never produce physical response.
- When an attached 012 `EventManager` is available, physics publishes frozen `physics:collision` or `physics:trigger` events on entered overlaps; publish failures are contained and recorded in diagnostics, never mutating physics state.
- Diagnostics keep the 008 field order and append additive non-enumerable fields (`lastDelta`, `observationCount`, `eventCount`) for compatibility.
- Unsupported polygon/partitioning/CCD fields are rejected atomically with `UNSUPPORTED_FEATURE`.

## Consequences
- 008/009 callers remain compatible; existing observation keys and diagnostics key order are preserved.
- Pair records gain additive metadata for 015 consumers/events.
- Event publication is observational and best-effort; queue failures do not affect simulation.
- Polygon collision, broad-phase optimization, and CCD remain explicit unsupported features.
