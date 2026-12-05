# Data Model: Physics Extensions

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## Extended body fields (additive to 008/009)

| Field | Type | Default | Rule |
|---|---|---|---|
| `acceleration` | finite vector `{x, y}` or scalar `{x:0,y:0}` | `{x:0,y:0}` | Applied each step |
| `gravityScale` | finite number | `1` | No bound; may be 0 or negative |
| `friction` | finite number >= 0 | `0` | Damping coefficient |
| `layer` | non-negative integer | `0` | Collision layer |
| `mask` | non-negative integer (bitmask) | documented all-bits value | Filter mask |
| `trigger` | boolean | `false` | Report overlap without response |

## Gravity configuration

Global gravity is a finite vector `{x, y}` with default `{x:0,y:0}`. Effective acceleration is `body.acceleration + gravity * body.gravityScale`.

## Integration formulas

- `velocity += effectiveAcceleration * delta`
- `velocity *= max(0, 1 - friction * delta)`
- `position += velocity * delta`

All fields are finite; `delta` is finite and positive (zero-delta behavior follows 008/009 contract). Rejections are atomic.

## CollisionObservation (frozen, extended)

Existing 008/009 fields plus `layerA`, `layerB`, `triggerA`, `triggerB`, and `kind` (`solid` or `trigger`). Pair order is deterministic by ascending body id.

## PointCollisionResult (frozen)

`{ point: {x,y}, matches: frozen integer[] }` where matches are body ids containing the point. Boundary is inclusive.

## CollisionEvent (frozen, 012)

Type `physics:collision` for solid pairs and `physics:trigger` for trigger pairs. Payload includes pair ids, observation `kind`, and trigger flags. Published only when 012 is attached.

## PHYSICS_ERROR_CODES (frozen)

`INVALID_BODY`, `INVALID_DELTA`, `INVALID_PHYSICS_VALUE`, `INVALID_LAYER`, `INVALID_TARGET`, `UNKNOWN_BODY`, `BODY_DESTROYED`, `FOREIGN_BODY`, `INVALID_STATE`, `MANAGER_DISPOSED`, `UNSUPPORTED_FEATURE`.

## PhysicsDiagnosticsSnapshot (frozen)

`state`, `bodyCount`, `lastDelta`, `stepCount`, `observationCount`, `eventCount`, `lastOperation`, `lastFailure`. Reads are observational; diagnostics survive disposal.

## Rules

- Layer pair eligible only when masks include each other's layer bits.
- Triggers never change velocity/position via response.
- Polygon/partitioning/CCD configuration fields reject with `UNSUPPORTED_FEATURE`.
