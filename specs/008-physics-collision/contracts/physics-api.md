# Physics API Contract

The physics API is the public surface game code uses to register opaque colliders, advance motion
by explicit fixed steps, observe overlaps and transitions through frozen snapshots, follow engine
lifecycle and inspect diagnostics. It defines no rendering, input, asset, DOM, network, scheduler,
wall-clock or game-specific behavior.

## Exported surface

| Export | Kind | Purpose |
|---|---|---|
| `Collider` | Class | Frozen, opaque handle with read-only identity and logical name and a hidden link to its issuing manager |
| `PhysicsManager` | Class | Registry, validation authority, lifecycle owner, step driver and diagnostics publisher |
| `ColliderState` | Frozen enum | `ENABLED`, `DISABLED` |
| `PhysicsManagerState` | Frozen enum | `DETACHED`, `ACTIVE`, `SUSPENDED`, `DISPOSED` |
| `PhysicsDiagnostics` | Class | Read-only snapshot builder; normally accessed through `manager.diagnostics` |
| `PhysicsError` | Error class | Physics-specific failure carrying the `EngineError` shape |
| `PHYSICS_ERROR_CODES` | Frozen enum | Stable error codes for programmatic handling |

All getters are read-only. Manager-owned metadata in snapshots is deeply frozen. The `owner` value
is returned as the same reference supplied by the caller and is neither copied, frozen, cloned,
serialized nor interpreted by the physics layer.

`ColliderState` describes the two participation states of an active collider: `ENABLED` maps to
`enabled === true` and `DISABLED` maps to `enabled === false`. `ColliderSnapshot` exposes the boolean
`enabled` field, not a separate `state` field.

## Manager states

| State | Meaning |
|---|---|
| `DETACHED` | Constructed but not attached; registration, updates, steps and reads are available |
| `ACTIVE` | Attached and running |
| `SUSPENDED` | Engine paused or stopped; reads, explicit updates and explicit steps remain available |
| `DISPOSED` | Terminal; mutating operations other than repeated `dispose()` reject `MANAGER_DISPOSED`, diagnostics remain readable |

`attach()` is idempotent in `ACTIVE` and `SUSPENDED`. `suspend()` is idempotent in `SUSPENDED`.
`resume()` is idempotent in `ACTIVE`. Other invalid transitions reject `INVALID_TRANSITION`.
`DISPOSED` is terminal: the first `dispose()` clears all active records, and every later `dispose()`
is an idempotent no-op that records no second disposal.

## Registry and read methods

| Member | Signature | Behavior |
|---|---|---|
| Register | `register(name, owner, shape, options = {})` | Returns one frozen `Collider` handle with a manager-scoped positive integer identity; validates all inputs before creating a record; duplicate active names reject `DUPLICATE_COLLIDER` |
| State snapshot | `getState(target)` | Returns one frozen `ColliderSnapshot` for an active collider; a rejected read records a rejection |
| Has collider | `hasCollider(target)` | Returns `true` only for an active collider owned by this manager; never throws, never resolves a target into a record and never records an operation |
| Identity list | `colliderIds` | Frozen integer array of active collider identities in ascending registration order; empty after disposal |
| Diagnostics | `diagnostics` | Frozen diagnostics snapshot; readable in every manager state, including `DISPOSED` |

Identities are manager-scoped, positive, monotonic across successful registrations and never reused.
A name is unique among active colliders; releasing a collider frees its name for reuse but never
frees its identity.

### Registration inputs

| Input | Rule | Rejection code |
|---|---|---|
| `name` | String whose trimmed form is non-empty; the trimmed form is stored | `INVALID_NAME` |
| `owner` | Required non-empty reference; stored by identity only | `INVALID_OWNER` |
| `shape` | `{ type: 'rectangle', width, height }` with both values finite and greater than zero, or `{ type: 'circle', radius }` with a finite radius greater than zero | `INVALID_SHAPE` |
| `options` | Plain object defaulting to `{}`; `x`, `y`, `velocityX`, `velocityY` finite numbers and `enabled` boolean | `INVALID_COLLIDER_VALUE` |

Defaults are `x = 0`, `y = 0`, `velocityX = 0`, `velocityY = 0` and `enabled = true`. `x` and `y` are
center coordinates. A "non-empty reference" excludes `undefined`, `null`, empty text and empty
array/map/set/plain object values. Validation order is `name`, `owner`, `shape`, `options`, then
duplicate-name detection; the first failure is thrown and no record is created.

## Mutation methods

| Member | Signature | Behavior |
|---|---|---|
| Set pose | `setPose(target, x, y)` | Replaces center coordinates with two finite numbers; affects only the targeted active collider |
| Set velocity | `setVelocity(target, velocityX, velocityY)` | Replaces velocity with two finite numbers; affects only the targeted active collider |
| Set shape | `setShape(target, shape)` | Replaces the shape with a supported rectangle or circle description; affects only the targeted active collider |
| Set enabled | `setEnabled(target, enabled)` | Replaces participation with a boolean; a disabled collider stays readable but does not move or participate in collisions |
| Release | `release(target)` | Removes the active record, retires the identity, clears dynamic fields and frees the logical name; earlier snapshots are unchanged |
| Dispose | `dispose()` | Terminal; first call clears every active record and transitions to `DISPOSED`; repeated calls are idempotent no-ops |
| Attach | `attach()` | `DETACHED` to `ACTIVE`; idempotent in `ACTIVE`/`SUSPENDED` |
| Suspend | `suspend()` | `ACTIVE` to `SUSPENDED`; idempotent in `SUSPENDED` |
| Resume | `resume()` | `SUSPENDED` to `ACTIVE`; idempotent in `ACTIVE` |

Every accepted mutation applies to exactly one targeted collider except `dispose()`, which clears
the whole registry. All mutations except repeated `dispose()` and idempotent lifecycle no-ops
record one operation. Mutating operations on a disposed manager reject `MANAGER_DISPOSED` before
target resolution.

## Motion and observation methods

| Member | Signature | Behavior |
|---|---|---|
| Step | `step(delta)` | Requires a positive finite number; linearly integrates every enabled collider as `x += velocityX * delta` and `y += velocityY * delta`, increments `stepCount` and records one operation |
| Collisions | `collisions()` | Returns a frozen `CollisionObservation` for the current state; never records an operation, starts a step or changes any collider value |

`step()` is available in `DETACHED`, `ACTIVE` and `SUSPENDED`. An invalid `delta` is rejected
atomically before any integration, step count change or observation change. No wall clock, frame
counter, scheduler, callback, promise or observer is used by any physics operation.

`collisions()` returns the same cached observation object until an observable change. After
disposal it returns an empty observation whose `step` equals the retained `stepCount`. Overlap
geometry, transition computation, pair ordering and cache invalidation are specified in
`collision-math.md`.

## Targets

A target may be a `Collider` handle issued by the manager or a positive integer identity owned by
the manager. A malformed target rejects `INVALID_TARGET`; a handle from another manager rejects
`FOREIGN_COLLIDER`; an unknown integer identity rejects `UNKNOWN_COLLIDER`; an explicitly released
identity rejects `COLLIDER_RELEASED`; an identity destroyed by disposal rejects
`COLLIDER_DESTROYED`. Because identities are manager-scoped, an integer that exists only in another
manager is `UNKNOWN_COLLIDER`, never `FOREIGN_COLLIDER`.

After manager disposal, previously issued identities are destroyed: `getState(target)` rejects
`COLLIDER_DESTROYED`, `hasCollider(target)` returns `false`, `colliderIds` is empty, `collisions()`
is empty, and `diagnostics` remains readable. Mutating methods still reject `MANAGER_DISPOSED`
first. Codes, phases, fields and atomicity rules are specified in `errors.md`.

## Collider snapshot

Fields appear in this exact order:

| Field | Type | Description |
|---|---|---|
| `id` | integer | Manager-scoped collider identity |
| `name` | string | Trimmed logical name |
| `owner` | opaque reference | Same reference supplied at registration |
| `shape` | frozen shape record | Manager-owned shape description |
| `x` | number | Center x coordinate |
| `y` | number | Center y coordinate |
| `velocityX` | number | Stored x velocity |
| `velocityY` | number | Stored y velocity |
| `enabled` | boolean | Participation state corresponding to `ColliderState` |

A rectangle shape record has fields in the order `type`, `width`, `height`. A circle shape record has
fields in the order `type`, `radius`. Each shape record is frozen. The snapshot and shape are
manager-owned and frozen; only `owner` remains the caller's opaque reference. Later motion, updates,
release and disposal never mutate an earlier snapshot.
