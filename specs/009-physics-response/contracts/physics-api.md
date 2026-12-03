# Physics API Contract: Physics Response

Extends 008 physics API. Existing 008 exports and behaviors remain unless explicitly marked additive.

## Additive exports

| Export | Kind | Purpose |
|---|---|---|
| `BodyType` | Frozen enum | `STATIC`, `KINEMATIC`, `DYNAMIC` body behavior vocabulary |

Existing exports remain: `Collider`, `PhysicsManager`, `ColliderState`, `PhysicsManagerState`, `PhysicsDiagnostics`, `PhysicsError`, `PHYSICS_ERROR_CODES`.

## Body types

| Value | Integration | Collision response |
|---|---|---|
| `STATIC` | No velocity integration during step | Never moved/velocity-changed by response; acts as infinite mass in response math |
| `KINEMATIC` | Integrates `x += vx*delta, y += vy*delta` | Never moved/velocity-changed by response; default for backward compatibility |
| `DYNAMIC` | Integrates `x += vx*delta, y += vy*delta` | Receives deterministic impulse and positional correction when participating |

## Registration

`register(name, owner, shape, options = {})` accepts additive options:

| Option | Default | Rule |
|---|---:|---|
| `bodyType` | `BodyType.KINEMATIC` | One of `BodyType` values |
| `mass` | `1` | Finite number > 0 |
| `restitution` | `0` | Finite number in inclusive range `0..1` |

Existing option validation rules remain. Validation order is deterministic; first invalid field rejects. Omitted response options preserve 008-compatible baseline behavior.

## Additive mutation

| Member | Signature | Behavior |
|---|---|---|
| Set body | `setBody(target, properties)` | Atomically validates and applies any subset of `bodyType`, `mass`, `restitution`; `properties` must be plain object; unknown fields reject; no partial mutation on failure |

`setBody` records one operation on success; rejection records rejection/failure per 008 rules. It invalidates observation cache when accepted because response participation may change.

Existing mutators remain unchanged.

## Collider snapshot

Existing field order remains, additive fields appended:

| Field | Type | Description |
|---|---|---|
| `id`..`enabled` | existing | Unchanged 008 fields/order |
| `bodyType` | string | One of `BodyType` |
| `mass` | number | Stored finite mass > 0 |
| `restitution` | number | Stored finite restitution 0..1 |

Snapshot remains frozen and manager-owned except opaque `owner`.

## Step and response

`step(delta)` remains explicit, positive finite delta, available in DETACHED/ACTIVE/SUSPENDED, rejected in DISPOSED. Sequence:

1. Validate delta and manager state.
2. Capture pre-step enabled overlap set for 008 transition semantics.
3. Integrate enabled colliders by body type.
4. Resolve deterministic response for post-integration overlaps.
5. Increment stepCount; compute observation; record operation.

Response rules:
- Only DYNAMIC bodies receive impulse/positional correction.
- STATIC and KINEMATIC never change from response.
- Disabled/released/destroyed colliders never participate.
- Identical inputs produce identical outputs.
- Non-finite computed state is never committed; operation rejects atomically.

## Collisions and diagnostics

`collisions()` keeps 008 `CollisionObservation` field order and semantics. Current pairs reflect post-step/post-response enabled overlaps. Entered/exited remain step transition sets per 008 comparison rules.

Diagnostics keep existing 008 fields/order. Additive diagnostics fields are not required in this increment; if added later, they must be appended and documented.

## Compatibility

- Existing 008 code that does not pass response options remains valid.
- Default `KINEMATIC` body type preserves 008 integration and no-impulse behavior.
- `engine.info`, attachment, lifecycle mapping, disposal order remain unchanged.