# Data Model: Physics and Collision

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Research**: [research.md](./research.md)

## Overview

Physics and collision add one manager-owned registry of collider records with frozen, on-demand views. Callers supply a trimmed logical name, an opaque owner reference, a supported two-dimensional shape and optional finite initial values. The manager owns identity, normalized shape metadata, pose, velocity, enabled state, step count, collision observations, operation records, failure records and diagnostics. No entity, component, renderer, scene, input, asset, DOM, network, browser-time or wall-clock model is introduced. Runtime dependencies remain zero.

Public exports are exactly `Collider`, `PhysicsManager`, `ColliderState`, `PhysicsManagerState`, `PhysicsDiagnostics`, `PhysicsError` and `PHYSICS_ERROR_CODES`. `Collider` is the frozen manager-issued handle class; internal collider records are never returned.

## Enumerations

### ColliderState

| Value | Meaning | Allowed transitions |
|-------|---------|---------------------|
| `ENABLED` | Collider moves during steps and participates in collisions | `DISABLED` via `setEnabled(target, false)`; retired on release or disposal |
| `DISABLED` | Collider remains readable but does not move or collide | `ENABLED` via `setEnabled(target, true)`; retired on release or disposal |

State values are frozen strings. Reads do not advance collider state.

### PhysicsManagerState

| Value | Meaning |
|-------|---------|
| `DETACHED` | Manager exists but has not been attached to an engine |
| `ACTIVE` | Manager is usable; engine is initialized, running or resumed |
| `SUSPENDED` | Manager remains usable while engine is paused, stopped or hidden; explicit steps and reads still work |
| `DISPOSED` | Terminal state; mutating operations other than repeated `dispose()` reject and diagnostics remain readable |

`DISPOSED` is terminal. Repeated `dispose()` is idempotent.

### PHYSICS_ERROR_CODES

`PHYSICS_ERROR_CODES` is a frozen map whose keys and values are identical strings.

| Code | Raised when |
|------|-------------|
| `INVALID_NAME` | `name` is not a non-empty string after trimming |
| `INVALID_OWNER` | `owner` is absent or empty for a string, array, map, set or plain object |
| `INVALID_SHAPE` | Shape type is unsupported or width, height or radius is absent, non-finite or not positive |
| `DUPLICATE_COLLIDER` | Active collider name already exists in the receiving manager |
| `INVALID_TARGET` | Target is not a `Collider` handle or positive integer identity |
| `UNKNOWN_COLLIDER` | Positive integer identity was never issued by the receiving manager |
| `FOREIGN_COLLIDER` | `Collider` handle was issued by another manager |
| `COLLIDER_RELEASED` | Target identity was retired by `release()` |
| `COLLIDER_DESTROYED` | Target identity was destroyed by manager disposal |
| `INVALID_STEP` | `delta` is missing, non-numeric, non-finite, zero or negative |
| `INVALID_COLLIDER_VALUE` | Pose, velocity, option or `enabled` value is invalid, including non-finite numbers |
| `MANAGER_DISPOSED` | Mutating operation is attempted after disposal |
| `INVALID_TRANSITION` | `attach()`, `suspend()` or `resume()` is called from an incompatible state |

## Entities

### Collider record (internal, manager-owned)

Manager-owned record for one supported two-dimensional shape. Internal fields appear in this exact order and are never returned directly.

| Field | Type | Owner | Validation / rule |
|-------|------|-------|-------------------|
| `id` | integer | Manager | Manager-scoped, strictly positive, monotonically increasing with registration order, never reused |
| `name` | non-empty string | Caller value, manager-owned metadata | Trimmed non-empty; unique among active colliders; released names may be reused |
| `owner` | opaque reference | Caller | Required and non-empty for strings/arrays/maps/sets/plain objects; never cloned, frozen or interpreted |
| `shape` | frozen normalized shape | Manager | Only `rectangle` or `circle`; manager-owned; extra input keys are discarded |
| `x` | finite number | Manager | Center coordinate in two-dimensional space |
| `y` | finite number | Manager | Center coordinate in two-dimensional space |
| `velocityX` | finite number | Manager | X velocity used by linear integration; initially 0 unless supplied as a finite option |
| `velocityY` | finite number | Manager | Y velocity used by linear integration; initially 0 unless supplied as a finite option |
| `state` | `ColliderState` | Manager | `ENABLED` initially; changed only by `setEnabled` or retirement |
| `released` | boolean | Manager | `false` until explicit release or disposal; retired records are not active |
| `handle` | frozen `Collider` handle | Manager | Manager-issued identity and name with hidden owner link; never exposes the record |

### ColliderHandle (exported as `Collider`)

Opaque, frozen manager-issued handle used for later operations.

| Field | Type | Rule |
|-------|------|------|
| `id` | integer | Matches the record identity; exposed and frozen |
| `name` | string | Snapshot of the registered logical name at registration time; exposed and frozen |
| `owner` | hidden | Private link to the issuing manager held in a private `WeakMap`; never exposed in reads, diagnostics or error details |

Handles from another manager are foreign and reject `FOREIGN_COLLIDER`. Handles for released or disposal-destroyed records reject with `COLLIDER_RELEASED` or `COLLIDER_DESTROYED`. Handle metadata cannot be mutated by callers.

### Normalized shapes

Input shapes are plain descriptors and are normalized to frozen manager-owned metadata. No caller shape object is retained.

| Shape | Exact normalized field order | Rule |
|-------|------------------------------|------|
| Rectangle | `type`, `width`, `height` | `type` is exactly `'rectangle'`; `width` and `height` are finite numbers greater than 0; rectangle is axis-aligned and centered at `(x, y)` with half-extents `width / 2` and `height / 2` |
| Circle | `type`, `radius` | `type` is exactly `'circle'`; `radius` is a finite number greater than 0; circle is centered at `(x, y)` |

Shape values are validated again on `setShape(target, shape)`. Rotation, polygons, convex hulls and three-dimensional volumes are excluded.

### ColliderSnapshot

Frozen, on-demand read view of one collider returned by `getState(target)`. Fields appear in this exact order.

| Field | Type | Rule |
|-------|------|------|
| `id` | integer | Copied from record |
| `name` | string | Copied from record |
| `owner` | opaque reference | Original caller-supplied reference; not copied, frozen or interpreted |
| `shape` | frozen normalized shape | Manager-owned metadata copied from record at read time |
| `x` | finite number | Current center X coordinate copied from record at read time |
| `y` | finite number | Current center Y coordinate copied from record at read time |
| `velocityX` | finite number | Current X velocity copied from record at read time |
| `velocityY` | finite number | Current Y velocity copied from record at read time |
| `enabled` | boolean | `true` when record state is `ENABLED`, otherwise `false` |

Snapshots are immutable manager-owned metadata except for the opaque caller reference. Later motion, updates, release and disposal never mutate an earlier snapshot.

### CollisionPair

Frozen record identifying one unordered pair of overlapping colliders. Fields appear in this exact order.

| Field | Type | Rule |
|-------|------|------|
| `firstId` | integer | Lower collider identity |
| `secondId` | integer | Higher collider identity; always greater than `firstId` |

Self-pairing is excluded. Each enabled pair appears once, ordered by ascending integer identity regardless of shape combination.

### CollisionObservation

Frozen, on-demand read view returned by `collisions()`. Fields appear in this exact order.

| Field | Type | Rule |
|-------|------|------|
| `step` | integer | Step count represented by the observation; 0 before any step |
| `currentPairs` | frozen array of frozen `CollisionPair` records | Pairs with positive overlap among enabled colliders at observation time |
| `enteredPairs` | frozen array of frozen `CollisionPair` records | Post-step pairs absent from the enabled pre-step set; empty before any step |
| `exitedPairs` | frozen array of frozen `CollisionPair` records | Pre-step pairs absent from the enabled post-step set; empty before any step |
| `currentCount` | integer | Length of `currentPairs` |
| `enteredCount` | integer | Length of `enteredPairs` |
| `exitedCount` | integer | Length of `exitedPairs` |

Overlap rules are exact: rectangle-rectangle uses strict half-extent sums on both axes; circle-circle uses strict center-distance comparison against the radius sum; rectangle-circle clamps the circle center to the rectangle bounds to find the closest point and requires strict distance less than the radius. Edge, tangent and exact-contact cases are non-overlap. Disabled, released and disposal-destroyed colliders never contribute pairs. Transitions are computed only from the enabled collision set immediately before a step versus the set immediately after that step. Accepted geometry or record changes (`register`, `setPose`, `setVelocity`, `setShape`, `setEnabled`, `release`, disposal) invalidate the derived cache; the next read recomputes `currentPairs` while retaining the latest step number and transition arrays. Reads never record operations or mutate state.

### OperationRecord

Frozen record of the most recent recorded manager operation. Fields appear in this exact order.

| Field | Type | Rule |
|-------|------|------|
| `sequence` | monotonic integer | Increments once per recorded accepted or rejected attempt; first record is 1 |
| `operation` | string | Public method name: `register`, `getState`, `setPose`, `setVelocity`, `setShape`, `setEnabled`, `step`, `release`, `dispose`, `attach`, `suspend` or `resume` |
| `colliderId` | integer or `null` | Target collider identity when determinable, otherwise `null` |
| `outcome` | `success` or `rejected` | Result of the attempt |
| `code` | string or `null` | Physics error code on rejection; `null` on success |
| `phase` | string or `null` | Failing phase on rejection; `null` on success |
| `field` | string or `null` | Offending field on rejection; `null` on success |

### FailureRecord

Frozen manager-owned detail for the most recent rejection. Fields appear in this exact order.

| Field | Type | Rule |
|-------|------|------|
| `code` | string | Stable `PHYSICS_ERROR_CODES` value |
| `message` | string | Non-empty human-readable message |
| `phase` | string | Public operation phase that produced the failure |
| `field` | string or `null` | Field associated with the failure or `null` |
| `colliderId` | integer or `null` | Target collider identity when applicable |

### PhysicsDiagnosticsSnapshot

Frozen on-demand view of manager health built by the exported `PhysicsDiagnostics` type. Fields appear in this exact order.

| Field | Type | Rule |
|-------|------|------|
| `state` | `PhysicsManagerState` | Current manager state |
| `colliderCount` | integer | Number of active collider records |
| `colliderIds` | frozen integer array | Active identities in registration order |
| `stepCount` | integer | Number of accepted steps; 0 initially |
| `currentPairCount` | integer | `currentCount` of the current collision observation |
| `enteredPairCount` | integer | `enteredCount` of the current collision observation |
| `exitedPairCount` | integer | `exitedCount` of the current collision observation |
| `lastOperation` | frozen `OperationRecord` or `null` | Latest recorded operation |
| `lastFailure` | frozen `FailureRecord` or `null` | Latest recorded rejection |

Diagnostics are cached until an observable operation, remain unchanged by inspection and remain readable after disposal. Nested records and arrays are deeply frozen.

### Supporting types

| Type | Rule |
|------|------|
| `PhysicsError` | Extends `EngineError`; `name` is `PhysicsError`; carries `code`, `message`, `phase`, `field` and deeply frozen `details` |
| `PhysicsDiagnostics` | Snapshot builder for `OperationRecord`, `FailureRecord` and `PhysicsDiagnosticsSnapshot`; constructs frozen records in the documented field order and holds no mutable state |

## Relationships

- A `PhysicsManager` owns zero or more active collider records, a trimmed-name index, retired identity tombstones, `stepCount`, operation/failure records and snapshot caches.
- Each collider record yields exactly one frozen `Collider` handle at registration and many `ColliderSnapshot` values over time; the hidden `WeakMap` link lets the issuing manager recognize its own handles.
- Collider records never contain engine entities, components, renderer objects or DOM references; `owner` is an opaque pass-through reference.
- `CollisionPair` records reference identities only, never records, handles or owners; observations are derived from active records and current poses.
- One `OperationRecord` and at most one `FailureRecord` are retained; `lastFailure` remains visible after later successful operations.
- An `Engine` may attach at most one `PhysicsManager` while `CREATED` and exposes it through a read-only `physics` getter; lifecycle calls observe or transition manager state but never mutate collider records.
- Renderer, scenes, input, entities, transforms, cameras, assets and game logic have no ownership or observation relationship with physics beyond the engine lifecycle calls described below.

## State Transitions

### Manager state transition table

| From | Operation | Condition | To | Recorded operation |
|------|-----------|-----------|----|--------------------|
| `DETACHED` | `attach()` | Manager not disposed | `ACTIVE` | `attach` success |
| `ACTIVE`, `SUSPENDED` | `attach()` | Manager not disposed | Unchanged | None; idempotent no-op |
| `ACTIVE` | `suspend()` | Manager not disposed | `SUSPENDED` | `suspend` success |
| `SUSPENDED` | `suspend()` | Manager not disposed | Unchanged | None; idempotent no-op |
| `SUSPENDED` | `resume()` | Manager not disposed | `ACTIVE` | `resume` success |
| `ACTIVE` | `resume()` | Manager not disposed | Unchanged | None; idempotent no-op |
| `DETACHED`, `ACTIVE`, `SUSPENDED` | `dispose()` | First disposal | `DISPOSED` | `dispose` success; records destroyed and active registry cleared |
| `DISPOSED` | `dispose()` | Repeated disposal | `DISPOSED` | None; idempotent no-op |
| Incompatible state | `suspend()`, `resume()` | Called from `DETACHED` | Unchanged | Rejection `INVALID_TRANSITION` with phase `suspend`/`resume` and field `state` |
| Any non-disposed state | Mutating method | Valid inputs | Unchanged manager state | Method name success |
| `DISPOSED` | Any mutating method except `dispose()` | Disposed manager | `DISPOSED` | Rejection `MANAGER_DISPOSED` |

Reads (`getState` success, `hasCollider`, `colliderIds`, `collisions`, `diagnostics`, manager state) never record successful operations. A rejected `getState` records one rejected `getState` operation and a failure record.

### Collider state and retirement text

```text
register(valid name, owner, shape, options) -> ENABLED active record
setEnabled(target, false) -> DISABLED active record
setEnabled(target, true) -> ENABLED active record
release(target) -> released tombstone; dynamic fields cleared; identity and name retired
dispose(any non-disposed manager state) -> destroyed tombstones for active records; DISPOSED manager
```

Disabled records remain readable and keep pose and velocity across steps. Released and destroyed identities reject later target-based operations with `COLLIDER_RELEASED` and `COLLIDER_DESTROYED`; they never reappear in steps, collisions or diagnostics. Already-returned snapshots and observations are unaffected by later retirement.

### Step and observation sequence

```text
step(valid delta):
  before = collision set of enabled colliders at current poses
  for each enabled collider: x += velocityX * delta; y += velocityY * delta
  stepCount += 1
  after = collision set of enabled colliders at updated poses
  enteredPairs = after - before
  exitedPairs = before - after
  observation = frozen snapshot of step, after, entered, exited and counts
  record one successful step operation
```

Before the first step, `collisions()` reports `step` 0 with empty transition arrays. Mutation-driven cache invalidation never creates entries or exits.

## Engine Integration

- `Engine.attachPhysics(manager)` is accepted once while the engine is `CREATED`; a second or late attachment rejects without changing `engine.info`.
- `initialize` calls `attach()` when the manager is `DETACHED`; `start` and `resume`, including return from hidden visibility, call `resume()` when suspended; `pause`, `stop` and hidden visibility call `suspend()` when active.
- Lifecycle mapping is state-only: collider records and snapshots are unchanged by these calls, and explicit steps remain available while suspended.
- Engine disposal calls physics `dispose()` exactly once in the sequence scenes → entities → transforms → cameras → assets → physics → renderer → input.
- No game-loop hook, renderer access, scene access, input access, DOM access, network access or wall-clock read is introduced; engines without physics retain previous behavior and public information.

## Validation Rules

- `name` must be a string with non-whitespace content; it is trimmed and stored as the trimmed value. Duplicate active names reject `DUPLICATE_COLLIDER` atomically.
- `owner` must be present; strings, arrays, maps, sets and plain objects must be non-empty. The exact reference is stored and returned, never copied, frozen or interpreted; later caller mutation does not affect manager metadata.
- `shape` must be `{ type: 'rectangle', width, height }` with finite `width > 0` and `height > 0`, or `{ type: 'circle', radius }` with finite `radius > 0`; other types, missing values, non-finite numbers and non-positive sizes reject `INVALID_SHAPE`.
- `options` default to `{ x: 0, y: 0, velocityX: 0, velocityY: 0, enabled: true }`; every supplied numeric option must be finite and non-boolean `enabled` rejects `INVALID_COLLIDER_VALUE`.
- `setPose(target, x, y)` and `setVelocity(target, velocityX, velocityY)` require finite numbers and write only their named fields on the resolved collider. `setEnabled(target, enabled)` requires a boolean. `setShape(target, shape)` reuses registration shape validation.
- Targets must be `Collider` handles issued by the receiving manager or positive integer identities owned by it; malformed, foreign, unknown, released and disposal-destroyed targets reject with `INVALID_TARGET`, `FOREIGN_COLLIDER`, `UNKNOWN_COLLIDER`, `COLLIDER_RELEASED` and `COLLIDER_DESTROYED` respectively.
- `step(delta)` requires a finite number greater than zero; invalid values reject `INVALID_STEP` before any collider changes and record the rejection.
- Overlap requires strict positive intersection; edge, tangent and duplicate-center self-pairing rules follow the exact geometry definitions above. Pairs are unique, ascending and exclude non-participating colliders.
- Rejections are atomic: identities, records, poses, velocities, shapes, enabled state, observations and operation history remain at pre-attempt values except the rejection record and failure record.
- `release(target)` removes the record from the active registry and name index, sets `released` to `true`, and clears dynamic fields to `x = 0`, `y = 0`, `velocityX = 0`, `velocityY = 0` and `state = DISABLED`; the retired identity and recorded name remain only for stable rejection, and no new snapshot can be produced. Disposal applies the same clearing to every active record before marking the manager `DISPOSED`.
- `hasCollider(target)` returns `false` for malformed, foreign, unknown, released and disposal-destroyed targets without throwing or recording. `colliderIds` returns a frozen array of active identities in registration order and records nothing.
- Reads never mutate state, create work, record successful operations or alter diagnostics; `getState` rejections are the sole read-path exception and are recorded.
- Diagnostics are cached per observable operation and deeply frozen; repeated reads return the same snapshot while unchanged and remain available after disposal.
- Disposal is terminal and idempotent; repeated `dispose()` adds no operation or state change, and a newly constructed manager starts empty.
