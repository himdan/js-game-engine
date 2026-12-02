# Data Model: Camera and Viewport

This feature has no persistent storage. All entities below are in-memory runtime concepts
derived from the feature specification, its clarifications and the decisions in
[`research.md`](./research.md).

## Point Snapshot

| Field | Type | Required | Default | Validation / behavior |
|---|---|---|---|---|
| `x` | Finite number | Always | `0` for defaults | MUST be finite in every returned point and in every projection input |
| `y` | Finite number | Always | `0` for defaults | MUST be finite in every returned point and in every projection input |

A point snapshot is deeply frozen and newly built for each projection or inversion read. A later
camera mutation never changes an earlier returned point. Points are the only spatial output of
this feature; no matrix, rotation or scale is returned from projection.

## Viewport

| Field | Type | Required | Default | Validation / behavior |
|---|---|---|---|---|
| `width` | Finite number | Always | `1` | MUST be finite and greater than zero |
| `height` | Finite number | Always | `1` | MUST be finite and greater than zero |

The viewport is stored as a frozen nested value inside camera state snapshots. Its center is
`(width / 2, height / 2)`. Changing viewport dimensions leaves camera position, rotation, zoom
and active selection unchanged, then applies bounds if bounds are present.

## World Bounds

| Field | Type | Required | Default | Validation / behavior |
|---|---|---|---|---|
| `minX` | Finite number | Always when bounds exist | `null` | MUST be finite and strictly less than `maxX` |
| `minY` | Finite number | Always when bounds exist | `null` | MUST be finite and strictly less than `maxY` |
| `maxX` | Finite number | Always when bounds exist | `null` | MUST be finite and strictly greater than `minX` |
| `maxY` | Finite number | Always when bounds exist | `null` | MUST be finite and strictly greater than `minY` |

Bounds are optional, deeply frozen when present, and constrain the axis-aligned viewport rectangle
only. Camera rotation is ignored for clamping. When bounds are present and the viewport fits, the
stored camera center is clamped after position, zoom, viewport or bounds changes. When the
viewport cannot fit, the center is placed at the bounds center. Clearing bounds sets the stored
value to `null` without changing position.

## Camera State Snapshot

| Field | Type | Description |
|---|---|---|
| `position` | Frozen `PointSnapshot` | Camera center in world coordinates |
| `rotation` | Finite number | Radians using the transform rotation convention |
| `zoom` | Finite number | Positive uniform scale from world offsets to screen offsets |
| `viewport` | Frozen `Viewport` | Viewport dimensions used to locate screen center |
| `bounds` | Frozen `WorldBounds` \| `null` | Active world bounds constraint or `null` |

The snapshot is deeply frozen and returned only by the owning manager. It contains no camera
handle, entity, manager, matrix or live internal reference.

## Camera

| Field | Type | Description |
|---|---|---|
| `id` | String (`e<counter>` from the entity identity) | Immutable, manager-visible identity |
| `entityId` | String | Read-only alias of `id`; stable after registration |
| `state` | `LIVE` \| `DESTROYED` | Exposed read-only; changed only by the owning manager |
| `_position` | Internal point values | `{ x, y }`; never exposed by reference |
| `_rotation` | Finite number | Internal radians value |
| `_zoom` | Finite number | Internal positive uniform scale |
| `_viewport` | Internal viewport values | `{ width, height }`; never exposed by reference |
| `_bounds` | Internal bounds values or `null` | Optional axis-aligned constraint |
| `_registrationOrder` | Monotonic integer | Source of deterministic active-camera fallback |
| `_owner` | `CameraManager` | Internal owning manager; set at registration and never transferred |

A `Camera` is an opaque handle. Its public surface exposes only `id`, `entityId` and `state`.
All mutations and value reads go through the owning `CameraManager` so validation, bounds and
diagnostics cannot be bypassed.

### Camera state transitions

| From | Allowed to | Trigger | Notes |
|---|---|---|---|
| (none) | `LIVE` | `manager.register(entity)` | Assigned the entity identity and inserted into the registry |
| `LIVE` | `DESTROYED` | Entity destruction or manager disposal | Removed from live registry and active selection |
| `DESTROYED` | None | — | Later targeted operations reject `CAMERA_DESTROYED` |

## CameraManager

| Field | Type | Description |
|---|---|---|
| `state` | `DETACHED` \| `ACTIVE` \| `SUSPENDED` \| `DISPOSED` | Lifecycle state; exposed read-only |
| `_registry` | Ordered `Map<id, Camera>` | Live cameras in registration order |
| `_destroyedIds` | `Set<string>` | Retired identities retained to report `CAMERA_DESTROYED` |
| `_activeCameraId` | String \| `null` | Current default camera identity, or `null` when cleared |
| `_nextRegistration` | Monotonic count | Source of deterministic registration order |
| `_operationSequence` | Monotonic count | Increments once per recorded operation attempt |
| `_lastOperation` | Operation record \| `null` | Most recent recorded attempt |
| `_lastFailure` | Failure record \| `null` | Most recent rejection |
| `_diagnosticsCache` | Frozen snapshot \| `null` | Cached observational snapshot, invalidated on observable change |
| `_entityObserver` | Hook \| `null` | Optional entity lifecycle notifications set by the engine |

The manager owns registration, camera values, active selection, bounds, point resolution,
lifecycle and diagnostics. It does not read a clock, accept frame timing or import any other
engine subsystem.

### Manager state transitions

| From | Allowed to | Trigger | Notes |
|---|---|---|---|
| `DETACHED` | `ACTIVE` | `attach()` | Engine initialization; cameras are unaffected |
| `ACTIVE` | `SUSPENDED` | `suspend()` | Engine pause or stop; every camera stays `LIVE` |
| `SUSPENDED` | `SUSPENDED` | `suspend()` when already suspended | Idempotent; no camera notification |
| `SUSPENDED` | `ACTIVE` | `resume()` | Engine start or resume; no camera notification |
| `ACTIVE` | `ACTIVE` | `resume()` when already active | Idempotent; no camera notification |
| `DETACHED` \| `ACTIVE` \| `SUSPENDED` | `DISPOSED` | `dispose()` | Terminal; clears every live camera exactly once |
| `DISPOSED` | `DISPOSED` | `dispose()` when already disposed | Idempotent; no state change and no second disposal record |
| `DISPOSED` | None | — | Later mutating operations other than `dispose()` reject `MANAGER_DISPOSED` |

`attach()` is idempotent while the manager is already `ACTIVE` or `SUSPENDED`. Invalid lifecycle
transitions reject with `INVALID_TRANSITION` and leave state unchanged. `dispose()` is idempotent
after terminal disposal and is the only mutating operation exempt from `MANAGER_DISPOSED`.
Camera reads and projections remain available while `SUSPENDED`.

## Target Resolution

| Target form | Resolution |
|---|---|
| Non-empty string | Trimmed identity; live camera resolves, destroyed identity rejects `CAMERA_DESTROYED`, unknown identity rejects `UNKNOWN_CAMERA` |
| `Camera` instance | Must belong to the receiving manager; otherwise rejects `FOREIGN_CAMERA` |
| `Entity` instance | Must have a camera in the receiving manager; a camera owned by another manager rejects `FOREIGN_CAMERA` |
| `null` or omitted with explicit target required | Rejects `INVALID_ENTITY` with field `target` |
| Any other value | Rejects `INVALID_ENTITY` with field `target` |

Operations that omit a camera target use `_activeCameraId`; when it is `null`, state reads,
projection and inversion reject `NO_ACTIVE_CAMERA` with field `target`. Explicit named targets
work regardless of active selection.

## Projection Math

For camera center `C`, rotation `r`, zoom `z`, viewport width `w`, height `h`, and point `P`:

```text
forwardOffset = rotate(-r)(P - C)
screenPoint = { x: w / 2 + z * forwardOffset.x, y: h / 2 + z * forwardOffset.y }

inverseOffset = { x: (screen.x - w / 2) / z, y: (screen.y - h / 2) / z }
worldPoint = C + rotate(r)(inverseOffset)
```

`rotate(theta)` uses the transform convention
`{ x: x * cos(theta) - y * sin(theta), y: x * sin(theta) + y * cos(theta) }`. Forward and inverse
results match within 1e-9 per component for finite inputs and positive zoom.

## Operation Record

| Field | Type | Description |
|---|---|---|
| `sequence` | Monotonic count | Increments once per recorded attempt |
| `operation` | String | `register`, `setPosition`, `setRotation`, `setZoom`, `setViewport`, `setBounds`, `clearBounds`, `setActive`, `clearActive`, `getState`, `getActive`, `worldToScreen`, `screenToWorld`, `destroy`, `lifecycle` or `dispose` |
| `cameraId` | String \| `null` | Target identity when applicable |
| `outcome` | `success` \| `rejected` | Result of the attempt |
| `code` | String \| `null` | Camera error code on rejection; `null` on success |
| `phase` | String \| `null` | Failing phase on rejection; `null` on success |
| `field` | String \| `null` | Offending field such as `target`, `x`, `y`, `rotation`, `zoom`, `width`, `height`, `minX`, `minY`, `maxX` or `maxY` |

Successful setters, bounds changes, active selection changes, point projections, internal destroy
notifications, state-changing lifecycle transitions and disposal record operations. Successful
identity, state, camera state, active-camera identity and diagnostics reads and idempotent
lifecycle calls do not. Rejected operations record the same code, phase and field reported to the
caller.

## Failure Record

| Field | Type | Description |
|---|---|---|
| `code` | String | Stable `CAMERA_ERROR_CODES` member |
| `message` | Human-readable string | Error message shown to the caller |
| `phase` | String | Operation phase in which the rejection occurred |
| `field` | String | Offending field |
| `cameraId` | String \| `null` | Target identity when applicable |

Only the latest failure is retained. A failure is a rejection record, not a thrown runtime
error; callers receive a `CameraError` with the same values.

## Diagnostics Snapshot

| Field | Type | Description |
|---|---|---|
| `state` | Manager state | `DISPOSED` makes disposal observable |
| `cameraCount` | Integer | Number of live cameras; zero after disposal |
| `cameraIds` | Frozen `string[]` | Live identities in registration order; empty after disposal |
| `activeCameraId` | String \| `null` | Active live camera identity or `null` |
| `lastOperation` | Frozen operation record \| `null` | Latest recorded attempt |
| `lastFailure` | Frozen failure record \| `null` | Latest rejection |

The snapshot, arrays and nested records are deeply frozen. A getter may return a cached object
until the next observable change; consumers must not rely on object identity across changes.
Reading diagnostics never projects a point and has no visible mutation side effects. Diagnostics
live at `manager.diagnostics` and `engine.cameras.diagnostics`; no fields are added to
`engine.info`.

## Entity Observer Hook

| Method | Trigger | Effect |
|---|---|---|
| `onEntityDestroyed(entityId)` | After an entity is removed from the entity registry | Target camera becomes `DESTROYED`; if it was active, the first remaining live camera in registration order becomes active |
| `onEntityManagerDisposed()` | After the entity manager disposes its registry | Unlinks the observer only; per-entity notifications have already removed camera records |

The hook is optional. `EntityManager` gains `attachCameraObserver(observer)`; no entity-only or
transform-only behavior changes when no camera observer is attached. The engine wires camera and
entity managers when both are attached, regardless of attachment order.

## Engine Integration

`Engine.attachCameras(manager)` mirrors `attachTransforms()`: it is allowed once while the engine
is `CREATED`, exposes `engine.cameras`, and is `null` before attachment. On initialize, start,
resume, pause, stop and visibility changes the engine applies the manager lifecycle mapping
without touching camera values, bounds or active selection. Disposal order is scenes → entities →
transforms → cameras → renderer → input; entity notification therefore occurs before camera
disposal. `engine.info` is unchanged.

## Relationships

- One `Camera` belongs to exactly one `CameraManager` for its lifetime.
- One registered entity has at most one live camera in a camera manager.
- One camera manager has at most one active camera and one ordered registry.
- One active-camera change rewrites no camera values or bounds.
- One active-camera destruction promotes exactly one remaining camera in registration order, or
  clears selection when none remain.
- One bounds change can rewrite the camera center but never changes rotation.
- One camera manager owns at most one ordered registry, one diagnostics cache and one entity
  observer hook.
- One engine owns at most one camera manager, attached through `attachCameras()`.
- Camera disposal clears all live cameras and bounds while retaining diagnostics.
