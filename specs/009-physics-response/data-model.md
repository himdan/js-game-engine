# Data Model: Physics Response

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Research**: [research.md](./research.md)

## Overview

Physics response extends 008 collider records with manager-owned body metadata. The manager remains the sole authority for identity, validation, fixed-step simulation, collision observation, lifecycle, and diagnostics. All runtime data remains in memory; no persistence, no runtime dependencies.

## Enumerations

### BodyType (new, frozen)

| Value | Meaning | Response behavior |
|-------|---------|-------------------|
| `STATIC` | Immovable collider | Does not integrate velocity; not moved by impulse or positional correction; can act as infinite-mass responder |
| `KINEMATIC` | Explicitly moved collider | Integrates velocity during step like 008; not moved/changed by collision response; default for backward compatibility |
| `DYNAMIC` | Physically responsive collider | Integrates velocity during step; receives impulse and positional correction when participating in response |

### ColliderState (unchanged)

`ENABLED`, `DISABLED`.

### PhysicsManagerState (unchanged)

`DETACHED`, `ACTIVE`, `SUSPENDED`, `DISPOSED`.

### PHYSICS_ERROR_CODES (unchanged set, clarified usage)

Existing 008 codes remain unchanged. Response property validation reuses `INVALID_COLLIDER_VALUE` with field `bodyType`, `mass`, `restitution`, or `properties`, preserving stable error vocabulary and 008 compatibility. No new error code is required for this increment.

## Entities

### Collider record (internal, additive fields)

Existing 008 internal fields remain. Additive response fields:

| Field | Type | Rule |
|-------|------|------|
| `bodyType` | `BodyType` | Default `KINEMATIC`; validated enum value |
| `mass` | finite number > 0 | Default `1`; stored for all types; only DYNAMIC uses inverse mass `1/mass`, STATIC/KINEMATIC use inverse mass `0` for response |
| `restitution` | finite number 0..1 | Default `0`; combined by lower restitution `min(a,b)` for pair response |

Public snapshot field order is authoritative; internal layout is implementation detail.

### ColliderSnapshot (frozen, additive)

Existing fields in exact order remain first:

1. `id`
2. `name`
3. `owner`
4. `shape`
5. `x`
6. `y`
7. `velocityX`
8. `velocityY`
9. `enabled`
10. `bodyType` *(additive)*
11. `mass` *(additive)*
12. `restitution` *(additive)*

All manager-owned fields frozen; `owner` remains opaque caller reference.

### CollisionObservation (unchanged)

Existing fields/order unchanged: `step`, `currentPairs`, `enteredPairs`, `exitedPairs`, `currentCount`, `enteredCount`, `exitedCount`. Pair records unchanged.

### PhysicsDiagnosticsSnapshot (unchanged by default)

Existing fields/order unchanged. Any additive field must be appended and documented in contract; first increment prefers no diagnostic field changes.

## Validation Rules

- `bodyType`: must be one of `BodyType.STATIC|KINEMATIC|DYNAMIC`.
- `mass`: finite number, `> 0`. Non-number/non-finite/<=0 rejects.
- `restitution`: finite number, `>= 0` and `<= 1`.
- `setBody`/response update: validates all supplied fields before mutation; unknown/invalid fields reject atomically.
- Response outputs: computed velocity/position must be finite; non-finite result rejects atomically with no committed state change.

## State Transitions

### Body behavior during step

| BodyType | Velocity integration | Impulse response | Positional correction |
|----------|----------------------|------------------|-----------------------|
| STATIC | No | No | No |
| KINEMATIC | Yes | No | No |
| DYNAMIC | Yes | Yes, if participating pair | Yes, if participating pair |

### Pair response participation

| Pair | Response |
|------|----------|
| DYNAMIC-DYNAMIC | Both receive impulse/correction by inverse mass |
| DYNAMIC-STATIC | Dynamic receives response; static unchanged |
| DYNAMIC-KINEMATIC | Dynamic receives response; kinematic unchanged |
| STATIC-STATIC | None |
| KINEMATIC-KINEMATIC | None |
| STATIC-KINEMATIC | None |
| Any pair with disabled/released/destroyed | None |

## Step Sequence

```text
step(delta):
  validate disposed + delta
  beforePairs = enabled overlap set at current poses (008 semantics)
  integrate enabled colliders:
    STATIC -> no position change from velocity
    KINEMATIC/DYNAMIC -> x += vx*delta; y += vy*delta
  resolve response deterministically on post-integration enabled overlaps:
    for each pair in ascending (firstId, secondId):
      if pair not response-participating: continue
      compute normal/penetration
      apply impulse to dynamic bodies
      apply positional correction to dynamic bodies
  stepCount += 1
  afterPairs = enabled overlap set at post-response poses
  entered/exited = diff(beforePairs, afterPairs) per 008
  cache observation
  record success
```

Invalid step or invalid committed response output causes atomic rejection before observable state changes.

## Relationships

- Collider record owns body metadata; no separate Body entity required.
- `BodyType` exported from physics config/index as public vocabulary.
- `PhysicsMath` owns pure geometry/response calculations; `PhysicsManager` owns sequencing and mutation.
- Diagnostics/observations remain manager-owned frozen snapshots.