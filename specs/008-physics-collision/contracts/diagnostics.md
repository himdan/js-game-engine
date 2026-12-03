# Diagnostics Contract: Physics

## Surface

| Member | Signature | Behavior |
|---|---|---|
| Manager diagnostics | `manager.diagnostics` | Read-only frozen snapshot of physics manager state |
| Engine access | `engine.physics.diagnostics` | Same snapshot when a manager is attached; `engine.physics` is `null` otherwise |

No physics fields are added to `engine.info`. The feature 001 diagnostic shape remains unchanged.

## Snapshot fields

Fields appear in this exact order:

| Field | Type | Description |
|---|---|---|
| `state` | `PhysicsManagerState` | Current manager state; `DISPOSED` makes disposal observable |
| `colliderCount` | Integer | Number of active colliders; zero after disposal |
| `colliderIds` | Frozen `number[]` | Active collider identities in ascending registration order; empty after disposal |
| `stepCount` | Integer | Number of accepted steps; starts at `0` and is retained after release and disposal |
| `currentPairCount` | Integer | Length of `currentPairs` in the observation for the current state; zero after disposal |
| `enteredPairCount` | Integer | Length of the filtered `enteredPairs` from the most recent step; zero before the first step and after disposal |
| `exitedPairCount` | Integer | Length of the filtered `exitedPairs` from the most recent step; zero before the first step and after disposal |
| `lastOperation` | Frozen operation record or `null` | Latest recorded attempt; `null` before any recorded attempt |
| `lastFailure` | Frozen failure record or `null` | Latest rejection; `null` before any rejection |

The pair counts use the same overlap rules and participation filtering as `collisions()`; they are
computed from current manager-owned state at diagnostics read time and never require a step or a
`collisions()` call. The snapshot, its arrays and all nested records are deeply frozen. Diagnostics
remain readable in every manager state, including `DISPOSED`. Reading diagnostics does not advance a
step, change a collider value, invalidate a caller-held snapshot or append an operation.

## Operation record fields

Fields appear in this exact order:

| Field | Type | Description |
|---|---|---|
| `sequence` | Monotonic integer | Starts at `1` and increments once per recorded attempt |
| `operation` | String | Invoked public method name: `register`, `getState`, `setPose`, `setVelocity`, `setShape`, `setEnabled`, `step`, `release`, `dispose`, `attach`, `suspend` or `resume` |
| `colliderId` | Integer \| `null` | Target identity when applicable; `null` for targetless operations such as `step`, `dispose` and lifecycle calls |
| `outcome` | `success` \| `rejected` | Result of the attempt |
| `code` | String \| `null` | Physics error code on rejection; `null` on success |
| `phase` | String \| `null` | Invoked operation name on rejection; `null` on success |
| `field` | String \| `null` | Offending field on rejection; `null` on success |

## Failure record fields

Fields appear in this exact order:

| Field | Type | Description |
|---|---|---|
| `code` | String | Stable `PHYSICS_ERROR_CODES` member |
| `message` | String | Human-readable rejection message |
| `phase` | String | Public operation that produced the rejection |
| `field` | String \| `null` | Offending field for rejections; always a documented field for the codes in `errors.md` |
| `colliderId` | Integer \| `null` | Resolvable identity in this manager, including a retired identity; `null` for malformed, unknown or foreign targets |

## Recording rules

- Successful `register`, `setPose`, `setVelocity`, `setShape`, `setEnabled`, `step`, `release`, the
  first `dispose()` and state-changing `attach`/`suspend`/`resume` transitions record operations.
- Successful `getState`, `hasCollider`, `colliderIds`, `collisions()` and `diagnostics` reads do not
  record operations.
- Idempotent `attach()`, `suspend()`, `resume()` and repeated `dispose()` calls do not record
  operations.
- Rejected operations record both `lastOperation` and `lastFailure` with matching code, phase and
  field; rejections are the only way `lastFailure` changes.
- Successful operations after a rejection update `lastOperation` only; `lastFailure` stays visible.
- Diagnostics are cached until an observable change and are rebuilt on the next read. Repeated
  reads with no observable change return the same snapshot object. Rejections invalidate the
  diagnostics cache but never invalidate the collision observation cache.
