# Research and Decision Log: Camera and Viewport

All Technical Context unknowns are resolved below. Each entry records its context,
decision, rationale, alternatives considered and consequences, and serves as the
feature-level ADR log required by the constitution.

## R-001: Orthographic point projection without matrices

**Context**: FR-010 through FR-014 require deterministic world-to-screen and screen-to-world
results from a camera center, rotation, zoom and viewport size. FR-030 and the constitution
require rendering-backend independence, and the feature must not expose a matrix.

**Decision**: `src/camera/CameraMath.js` is the only projection authority. It treats a camera as
an orthographic 2D frame: subtract the camera center, rotate by the negative camera rotation,
multiply by positive uniform zoom, then translate by half the viewport size. Inversion performs
the operations in reverse. Only `{ x, y }` point snapshots are returned; no matrix, transform
record or renderer object is exposed.

**Rationale**: The selected transform layer already supplies world positions in the same axis
convention, so a point projection is sufficient for renderable placement, pointer tools and
debug overlays. A fixed translate-rotate-scale-translate order is reproducible and easy to
assert without a rendering surface.

**Alternatives considered**: Perspective projection was rejected by the 2D scope. Matrix
exposure was rejected by the no-matrix decision. Projecting full transform records would couple
camera math to transform rotation and scale and was rejected by clarification. Renderer-owned
projection was rejected by rendering-backend independence.

**Consequences**: Camera output is a point, not a transformed primitive. Rotation and scale of a
world transform remain the responsibility of later renderable or animation layers.

## R-002: Point-like projection inputs

**Context**: Clarification 2026-11-30 asked whether projection requests accept only `{ x, y }` or
also a full transform snapshot from feature 005.

**Decision**: Projection and inversion accept only point-like `{ x, y }` inputs with finite
coordinates. Callers projecting a transform pass `transform.position`. Non-finite coordinates
reject with a stable code, phase and field before a result is produced.

**Rationale**: Points are the smallest shared vocabulary between transforms, renderers, pointer
devices and debug tools. Shape detection of full transform snapshots would add coupling and
ambiguity when a caller wants to project only one component.

**Alternatives considered**: Accepting both shapes was rejected because implicit shape detection
hides input errors. Accepting only transform snapshots was rejected because pointer and viewport
coordinates are not transforms. Returning NaN for invalid points was rejected by the later
clarification.

**Consequences**: Contracts validate `x` and `y` independently and report them as offending
fields. Camera core has no import from `src/transform/`.

## R-003: Radians and rotation direction

**Context**: FR-006 requires radians and the same positive direction convention as transform
management. FR-010 and FR-011 require inverse operations that round-trip within 1e-9.

**Decision**: Rotation is a finite number of radians using the same sine/cosine orientation as
`src/transform/TransformMath.js`: positive rotation maps `(x, y)` to
`(x * cos - y * sin, x * sin + y * cos)`. World-to-screen projection uses `-rotation` for the
offset from the camera center; screen-to-world inversion uses `+rotation` for the offset from the
viewport center.

**Rationale**: Reusing the transform rotation convention prevents sign drift when a camera is
placed from a transform world snapshot. Applying the negative angle in forward projection is the
standard inverse-camera transform.

**Alternatives considered**: Degrees were rejected by the established transform convention. A
different screen-space sign convention was rejected because it would require callers to remember
two rotation vocabularies. Floating tolerance looser than 1e-9 was rejected by SC-004.

**Consequences**: Rotating a camera counter-rotates the world on screen. Round-trip tests assert
both coordinates within 1e-9.

## R-004: Defaults, finite values and viewport sizing

**Context**: FR-003 through FR-005 require deterministic defaults and independent setters. SC-001
and SC-002 require isolation across many cameras and unchanged unrelated fields.

**Decision**: Defaults are position `{ x: 0, y: 0 }`, rotation `0`, zoom `1`, viewport
`{ width: 1, height: 1 }`, and no bounds. Position and rotation must be finite; zoom must be
finite and greater than zero; viewport width and height must be finite and greater than zero.
Every setter validates before mutation and changes only its named field. The unit-square default
avoids an arbitrary pixel size while remaining deterministic.

**Rationale**: Independent setters make camera updates composable and testable. Positive zoom
keeps inversion defined and preserves a single scalar scale. A neutral default keeps a fresh
camera mathematically valid until an application supplies a real viewport.

**Alternatives considered**: Negative zoom was rejected because reflection would make inversion
and bounds surprising. A fixed pixel default was rejected as game-specific. Grouped setters were
rejected because they would make unrelated-field isolation harder to assert.

**Consequences**: The demo sets a real viewport immediately. Tests assert defaults explicitly and
verify that a rejected setter leaves every value unchanged.

## R-005: Active camera selection and deterministic fallback

**Context**: Clarification 2026-11-30 selected automatic activation of the first registered
camera. FR-007 through FR-009, FR-023 and FR-024 define selection, clearing and destruction
behavior.

**Decision**: `CameraManager` auto-activates the first registered camera and leaves it active on
later registrations. `setActive()` replaces the selection with a live camera in the same manager;
`clearActive()` removes it. Projection requests with no explicit camera reject when no camera is
active. Destroying the active camera removes its record and activates the first remaining live
camera in registration order; if none remain, active selection becomes `null`.

**Rationale**: Auto-activation makes a single-camera setup immediately usable, while registration
order gives destruction fallback a deterministic answer. Explicit named-camera projections remain
available even when no active camera exists.

**Alternatives considered**: Requiring explicit selection was rejected by clarification.
Activating every new camera was rejected because it would make setup order silently change the
default camera. Leaving active selection empty after destruction was rejected because it would
break otherwise valid no-target projections.

**Consequences**: Diagnostics expose `activeCameraId` as `null` only when no live camera remains
or selection was explicitly cleared. Tests cover first registration, replacement, clearing and
destruction fallback.

## R-006: Bounds constrain the axis-aligned viewport

**Context**: Clarification 2026-11-30 decided that rotation is ignored for bounds clamping.
FR-015 through FR-019 and SC-007 through SC-009 define validation and clamping behavior.

**Decision**: Bounds are an optional finite rectangle with `minX < maxX` and `minY < maxY`. When
present, the stored camera center is clamped after position, zoom, viewport or bounds changes so
the axis-aligned viewport rectangle fits inside bounds whenever possible. If the viewport cannot
fit, the center becomes the bounds center. Rotation never affects clamping. Clearing bounds
removes the constraint without rewriting stored values.

**Rationale**: Ignoring rotation keeps rotation neutral, which is easier to reason about and
test. Clamping stored values rather than maintaining a separate effective center avoids two
competing definitions of camera position. Centering an oversized viewport is deterministic and
avoids arbitrary edge selection.

**Alternatives considered**: Clamping rotated viewport corners was rejected by clarification.
Rejecting rotation with bounds was rejected as unnecessarily restrictive. Keeping an unclamped
stored center plus a derived effective center was rejected because diagnostics and callers would
need two position concepts.

**Consequences**: A bounded camera can still rotate without moving. Tests assert clamping for
position, zoom, viewport resize, oversized viewport, clear bounds and invalid bounds.

## R-007: Dedicated manager with explicit engine and entity integration

**Context**: FR-001, FR-023 through FR-027 and the architecture constraints require one
authority for camera state, clean lifecycle mapping and cleanup when entities disappear.

**Decision**: `src/camera/CameraManager.js` is the sole owner of camera records, keyed by stable
identity within one manager scope. `Engine.attachCameras(manager)` mirrors
`attachEntities()`/`attachTransforms()`: one attachment while `CREATED`, a read-only
`engine.cameras` surface, and lifecycle mapping in initialize, start, resume, pause, stop and
visibility changes. `src/entity/EntityManager.js` gains `attachCameraObserver(observer)` with
`onEntityDestroyed(entityId)` and `onEntityManagerDisposed()` notifications. Public exports are
added in `src/index.js`.

**Rationale**: A dedicated manager keeps camera state independent of scenes, rendering, physics,
input and transforms while still reacting to entity lifecycle. Mirroring existing attachment
contracts minimizes new concepts and avoids scheduler changes. Explicit hooks prevent stale
active-camera records without polling.

**Alternatives considered**: Scene-owned cameras were rejected by separation of concerns.
Renderer-owned cameras were rejected by rendering-backend independence. Storing cameras as
generic entity components was rejected because it duplicates ownership and bypasses validation.
Polling entities for destruction was rejected in favor of explicit hooks.

**Consequences**: A manager works standalone without an engine. An engine without a camera
manager behaves as in features 001 through 005. Cross-manager camera targets reject as
`FOREIGN_CAMERA` rather than silently sharing records.

## R-008: Stable CameraError vocabulary

**Context**: FR-020 through FR-022 and FR-033 require a stable code, readable message, operation
phase and offending field for every rejection, with no partial state change.

**Decision**: `src/errors/CameraError.js` extends `EngineError` and freezes
`CAMERA_ERROR_CODES` with exactly these values: `INVALID_ENTITY`, `UNKNOWN_CAMERA`,
`DUPLICATE_CAMERA`, `FOREIGN_CAMERA`, `CAMERA_DESTROYED`, `INVALID_POSITION`,
`INVALID_ROTATION`, `INVALID_ZOOM`, `INVALID_VIEWPORT`, `INVALID_BOUNDS`, `INVALID_POINT`,
`NO_ACTIVE_CAMERA`, `MANAGER_DISPOSED` and `INVALID_TRANSITION`. Validation always precedes
mutation.

**Rationale**: A camera-specific error class keeps failures distinguishable from entity,
transform, scene and input failures while preserving the established `EngineError` shape. Stable
codes and field names make rejection assertions precise and independent of message wording.

**Alternatives considered**: Reusing raw `EngineError` or `EntityError` was rejected because
callers could not distinguish camera failures. Reusing `TransformError` was rejected for the same
reason. Message-based handling was rejected as brittle.

**Consequences**: Every documented rejection path has one code, phase and field rule. The latest
rejection is observable through diagnostics, and rejected operations leave all camera values and
active selection unchanged.

## R-009: Bounded, cached diagnostics

**Context**: FR-028 and FR-029 require counts, registration-order identities, active identity,
the latest operation and the latest failure without exposing mutable internals or causing side
effects.

**Decision**: `src/camera/CameraDiagnostics.js` builds frozen snapshots containing `state`,
`cameraCount`, `cameraIds`, `activeCameraId`, `lastOperation` and `lastFailure`. The manager
caches the snapshot and invalidates it only after observable changes. Only the latest operation
and latest failure are retained. Diagnostics remain readable after disposal and report zero live
cameras.

**Rationale**: A small frozen snapshot is cheap to read and safe to assert. Bounding retained
records prevents growth with frames or operations. Excluding camera records and points prevents
diagnostics from becoming a mutable back door into camera state.

**Alternatives considered**: A rolling event log was rejected because it grows without bound.
Exposing live maps was rejected by FR-028 and FR-029. Adding camera fields to `engine.info` was
rejected because feature 001 tests assert its exact keys.

**Consequences**: `engine.cameras.diagnostics` is the engine-level surface. Reading diagnostics
never projects a point and has no visible mutation side effects.

## R-010: No frame-driven updates

**Context**: FR-012, FR-013, FR-026 and SC-011 require changes to be visible on the next read and
require pause, resume, stop and visibility changes to be neutral.

**Decision**: Projection and inversion are computed on demand by `src/camera/CameraMath.js` when
read. There are no dirty flags, frame propagation passes or `GameLoop` hooks. Engine lifecycle
calls in `src/engine/Engine.js` only change manager state; they never create, destroy or alter
camera records, bounds or active selection.

**Rationale**: On-demand resolution removes timing from correctness, which makes repeated reads
and bounds changes deterministic in tests. It also avoids scheduler coupling in an increment
where no camera system runs per frame.

**Alternatives considered**: Per-frame camera propagation was rejected because it introduces
timing-dependent visibility and scheduler changes. Precomputed projection caches were rejected
because they require invalidation discipline and can go stale. Input-driven pan and zoom were
rejected as outside this increment.

**Consequences**: Point-read cost is constant per call. Benchmarks measure direct reads without
rendering or a frame loop.

## R-011: No runtime dependencies and Docker-only validation

**Context**: FR-031, FR-032 and SC-013 require deterministic verification without a browser,
wall-clock time, rendering surface or network, with no new installation step.

**Decision**: The implementation uses native ES modules only. `src/index.js` exports the camera
API without adding packages; defaults remain in `src/camera/config.js` and math remains in
`src/camera/CameraMath.js`. Validation runs in the existing Docker Compose environment with
injected deterministic inputs and fakes.

**Rationale**: Native implementation preserves engine independence and keeps the subsystem
testable in isolation. Docker-only validation reuses the established environment and avoids host
toolchain drift or new dependency management.

**Alternatives considered**: A matrix or vector npm package was rejected because R-001 needs no
matrix and FR-032 forbids runtime dependencies. A host Node.js installation was rejected because
no new installation step is allowed. A browser-only harness was rejected because validation must
be deterministic and headless. Rendering integration tests as prerequisites were rejected by
rendering-backend independence.

**Consequences**: Tests assert point math directly and exercise observer and lifecycle behavior
with fakes. The dependency and installation contracts of features 001 through 005 are unchanged.
