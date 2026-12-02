# Feature Specification: Camera and Viewport

**Feature Branch**: `006-camera-viewport`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Start the camera feature using the Spec Kit workflow — an orthographic 2D camera and viewport layer that converts deterministic world transforms into frozen screen-space snapshots and reverse screen-to-world snapshots, with pan, zoom, rotation, viewport sizing and lifecycle/diagnostics, without rendering or DOM access in core."

## Clarifications

### Session 2026-11-30

- Q: When a rotated camera has world bounds, should bounds clamping consider the rotated viewport corners or only the axis-aligned viewport size? → A: Ignore rotation; bounds constrain the axis-aligned viewport size, so rotating in place never shifts the camera center.
- Q: Should registering the first camera in a manager automatically make it the active camera? → A: Yes; the first registered camera becomes active automatically and later registrations leave it active.
- Q: Should projection requests accept only a point-like `{ x, y }`, or should they also accept a full transform snapshot from feature 005? → A: Accept points only; callers pass `transform.position` when projecting from transforms.
- Q: What should happen when a projection or inversion request contains a non-finite `x` or `y` value? → A: Reject the request before returning a result and report the offending field.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Register and Configure Cameras (Priority: P1)

A game developer needs a reusable camera record that defines how a 2D world is framed on a viewport. The camera layer lets the developer register cameras, set a camera's world position, rotation, zoom and viewport size, and choose which camera is active, without creating rendering behavior or depending on a browser surface.

**Why this priority**: Projection and inverse projection cannot be trusted until camera state has deterministic defaults and independent setters.

**Independent Test**: Register two cameras, read their defaults, change one camera's position, rotation, zoom and viewport size, and verify the other camera is unchanged and that the changed values are read back consistently.

**Acceptance Scenarios**:

1. **Given** a new camera manager, **When** a camera is registered, **Then** it has a stable identity and deterministic defaults for position, rotation, zoom and viewport size.
2. **Given** a registered camera, **When** its position, rotation, zoom or viewport size is replaced independently, **Then** subsequent reads return the new value and all other fields remain unchanged.
3. **Given** two cameras in one manager, **When** one camera changes, **Then** the other camera is unchanged.
4. **Given** an empty camera manager, **When** the first camera is registered, **Then** it becomes active automatically.
5. **Given** several cameras, **When** one is selected as active, **Then** operations that omit a camera target use that camera and the previous active selection is replaced.
6. **Given** a camera from another manager, **When** a camera operation targets it, **Then** the operation is rejected with an actionable error and no state changes.

---

### User Story 2 - Project World Positions to Screen Positions (Priority: P1)

A game developer needs to know where a world position lands on the viewport so a renderer can place draw submissions without owning camera math. The camera layer applies the active or explicitly named camera's center, rotation and zoom and returns an immutable screen point.

**Why this priority**: World-to-screen projection is the smallest useful camera behavior and is required before any renderable layer can be added.

**Independent Test**: Register a camera, set its position, rotation, zoom and viewport size, project several world positions, and verify the screen points are deterministic, independent of frame timing and unchanged by later reads.

**Acceptance Scenarios**:

1. **Given** a camera at the default position and zoom with a known viewport size, **When** a world position equal to the camera center is projected, **Then** the screen point is the viewport center.
2. **Given** a camera with zoom greater than one, **When** a world position is projected, **Then** its offset from the viewport center is scaled by that zoom.
3. **Given** a camera with a rotation, **When** a world position is projected, **Then** the offset from the camera center is rotated by the negative camera rotation before scaling.
4. **Given** unchanged camera state, **When** the same world position is projected repeatedly, **Then** every result is equivalent and independent of earlier returned snapshots.
5. **Given** an earlier screen snapshot, **When** camera state later changes, **Then** that snapshot does not change.
6. **Given** a projection request that omits a camera target while no camera is active, **When** the projection is attempted, **Then** it is rejected without changing camera state.

---

### User Story 3 - Convert Screen Positions Back to World Positions (Priority: P1)

A game developer needs the inverse projection so pointer positions, debug overlays and placement tools can be interpreted in world coordinates. The camera layer applies the inverse rotation and zoom around the viewport center and returns an immutable world point.

**Why this priority**: Round-tripping between coordinate spaces is required for interactive tools and for validating that the projection contract is internally consistent.

**Independent Test**: Choose a camera configuration and several world points, project each point to screen space, invert each screen point, and verify the result matches the original world point within a defined numerical tolerance.

**Acceptance Scenarios**:

1. **Given** the viewport center and a configured camera, **When** the center is inverted, **Then** it returns the camera's world position.
2. **Given** a world point projected to screen space, **When** that screen point is inverted using the same camera state, **Then** it returns the original point within 1e-9 on each component.
3. **Given** unchanged camera state, **When** the same screen point is inverted repeatedly, **Then** every result is equivalent and independent of earlier returned snapshots.
4. **Given** an earlier world snapshot, **When** camera state later changes, **Then** that snapshot does not change.
5. **Given** a non-positive zoom, **When** either projection direction is requested, **Then** the request is rejected before any state changes.

---

### User Story 4 - Keep Framing Deterministic Across Viewport and Bounds Changes (Priority: P2)

A game developer needs camera framing to remain predictable when the viewport is resized or when the world is bounded. The camera layer updates viewport dimensions without altering camera values and applies optional world bounds consistently to position, zoom and viewport changes.

**Why this priority**: Resize and bounds behavior are the most common sources of camera drift and make framing hard to reproduce across runs.

**Independent Test**: Set viewport dimensions and world bounds, change camera position, zoom and viewport size, and verify the stored camera center and both projection directions remain within the declared bounds and change only when expected.

**Acceptance Scenarios**:

1. **Given** a camera with a viewport size, **When** only the viewport size changes, **Then** position, rotation, zoom and active selection remain unchanged.
2. **Given** a world bounds rectangle, **When** the camera center or viewport size would show area outside the bounds, **Then** the center is adjusted so the axis-aligned viewport rectangle stays inside the bounds whenever it fits, and camera rotation does not affect that adjustment.
3. **Given** a viewport larger than the declared bounds, **When** bounds are applied, **Then** the camera center is placed at the bounds center.
4. **Given** a bounded camera, **When** bounds are cleared, **Then** the stored camera values remain available and future projections no longer clamp to the former bounds.
5. **Given** a bounds rectangle whose minimum is not less than its maximum on any axis, **When** bounds are set, **Then** the request is rejected without changing camera state.

---

### User Story 5 - Reject Invalid Camera Operations (Priority: P2)

A game developer needs precise feedback when camera data or targets are invalid, so framing mistakes are found at the point of misuse and never leave a partially updated camera.

**Why this priority**: A small, stable error vocabulary keeps camera state intact and makes failures easy to assert in tests.

**Independent Test**: Attempt non-finite positions and rotations, non-positive zoom and viewport dimensions, invalid bounds, unknown cameras, foreign cameras and projections without an active camera; verify each rejection reports a stable code, phase and field and leaves all camera state unchanged.

**Acceptance Scenarios**:

1. **Given** a request to set a non-finite position or rotation, **When** the update is attempted, **Then** it is rejected naming the offending field.
2. **Given** a request to set zero or negative zoom, **When** the update is attempted, **Then** it is rejected naming the offending zoom field.
3. **Given** a request to set zero, negative or non-finite viewport dimensions, **When** the update is attempted, **Then** it is rejected naming the offending field.
4. **Given** an unknown, destroyed or foreign camera target, **When** a camera operation targets it, **Then** the operation is rejected with a stable reason and no state changes.
5. **Given** a rejected operation, **When** diagnostics are inspected, **Then** the rejection code, phase and offending field are observable.
6. **Given** a projection or inversion request with a non-finite point coordinate, **When** the request is attempted, **Then** it is rejected naming the offending field and no point is returned.
7. **Given** a rejected update, **When** cameras are read afterward, **Then** all values and active selection are exactly as they were before the attempt.

---

### User Story 6 - Keep Camera Lifecycle and Diagnostics Explicit (Priority: P3)

A game developer needs entity destruction, manager disposal and engine lifecycle changes to clean up camera state without mutating unrelated cameras, and needs to inspect camera state without changing it.

**Why this priority**: Stale active cameras or records would corrupt framing long after a game object is gone, and observability makes camera behavior assertable without instrumenting game code.

**Independent Test**: Build two cameras, destroy the active camera, verify the remaining camera becomes active; dispose the manager and verify all records are cleared; attach a manager to an engine and verify pause, resume, stop and visibility changes leave camera values unchanged.

**Acceptance Scenarios**:

1. **Given** an active camera whose entity is destroyed, **When** destruction is processed, **Then** its record is removed and the first remaining camera in registration order becomes active.
2. **Given** a camera manager, **When** it is disposed, **Then** all camera records and bounds are cleared, active selection is cleared, later mutating operations other than `dispose()` reject, and a repeated `dispose()` is idempotent.
3. **Given** a fresh manager after disposal, **When** it is created, **Then** it starts empty and accepts new camera records.
4. **Given** an engine with an attached camera manager, **When** the engine pauses, resumes, stops or changes visibility, **Then** every camera value and active selection is unchanged.
5. **Given** an attached manager, **When** the engine is disposed, **Then** the camera manager is disposed once and diagnostics remain readable.
6. **Given** cameras and a rejected operation, **When** diagnostics are inspected, **Then** camera count, identities in registration order, active identity, the latest operation and the latest failure are observable and immutable.

---

### Edge Cases

- Zoom must remain finite and greater than zero; screen-to-world inversion is undefined at zero and must reject.
- Projection and inversion point coordinates must be finite; non-finite inputs must reject before a result is produced.
- Viewport width and height must be finite and greater than zero; projection still works with fractional viewport sizes.
- Bounds must be a finite rectangle with minimum strictly less than maximum on both axes.
- A viewport that cannot fit inside bounds must be centered in those bounds rather than clamped to an edge.
- Destroying the active camera must not clear unrelated cameras and must choose a deterministic replacement.
- Disposing a manager must clear every record while leaving diagnostics readable.
- A returned screen or world point must remain unchanged after later camera mutations.
- Operations targeting a camera from another manager must be rejected without affecting either manager.
- Engine pause, resume, stop and visibility changes must not recompute or mutate stored camera state.
- All behavior must be verifiable without a browser, wall-clock time, rendering surface or network access.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide a camera manager that registers camera records independently of rendering, entities and scenes.
- **FR-002**: Each camera record MUST have a stable identity owned by exactly one camera manager.
- **FR-003**: A newly registered camera MUST have deterministic defaults for position, rotation, zoom and viewport size.
- **FR-004**: Position, rotation, zoom and viewport size MUST be readable and replaceable independently while all other camera fields remain unchanged.
- **FR-005**: Position and rotation values MUST be finite, zoom MUST be finite and greater than zero, and viewport width and height MUST be finite and greater than zero.
- **FR-006**: Rotation MUST be expressed in radians using the same positive direction convention as transform management.
- **FR-007**: The system MUST make the first registered camera active automatically, MUST allow a later registered camera to become active and MUST allow active selection to be cleared.
- **FR-008**: Projection and inverse-projection requests MUST use an explicitly named camera when supplied and the active camera otherwise.
- **FR-009**: A projection request with no explicit camera and no active camera MUST be rejected without changing state.
- **FR-010**: World-to-screen projection MUST accept a point-like `{ x, y }` input and return an immutable point computed by translating the world point by the negative camera center, rotating by the negative camera rotation, scaling by zoom and translating to the viewport center.
- **FR-011**: Screen-to-world inversion MUST accept a point-like `{ x, y }` input and return an immutable point computed by translating the screen point by the negative viewport center, dividing by zoom, rotating by the camera rotation and translating by the camera center.
- **FR-012**: Projection and inversion MUST depend only on camera state and supplied points, not on frame timing, rendering state or wall-clock time.
- **FR-013**: Repeated reads over unchanged camera state MUST return equivalent results and every returned point MUST remain unchanged after later camera mutations.
- **FR-014**: Applying screen-to-world inversion to a world-to-screen projection MUST return the original world point within 1e-9 on each component for finite inputs and positive zoom.
- **FR-015**: The system MUST support optional axis-aligned world bounds with finite minimum and maximum values where each minimum is strictly less than its maximum.
- **FR-016**: When bounds are present and the viewport fits inside them, the camera center MUST be adjusted so the axis-aligned viewport rectangle stays inside the bounds after position, zoom, viewport or bounds changes; camera rotation MUST NOT affect that adjustment.
- **FR-017**: When the viewport cannot fit inside bounds, the camera center MUST be placed at the bounds center.
- **FR-018**: Clearing bounds MUST remove the constraint without changing stored camera values and MUST affect subsequent projections.
- **FR-019**: Invalid bounds MUST be rejected before any camera or active-selection value changes.
- **FR-020**: Every rejected operation MUST report a stable code, readable message, operation phase and offending field.
- **FR-021**: Rejected updates MUST leave all camera values, bounds and active selection unchanged.
- **FR-022**: Operations targeting an unknown, destroyed or foreign camera MUST be rejected with a stable reason and no state changes.
- **FR-023**: Destroying an entity with a registered camera MUST remove that camera record and, when it was active, activate the first remaining camera in registration order.
- **FR-024**: Disposing the camera manager MUST clear all camera records and bounds, clear active selection, reject later mutating operations other than a repeated `dispose()` call, keep that repeated call idempotent, and keep diagnostics readable.
- **FR-025**: A fresh camera manager created after disposal MUST start empty and accept new camera records.
- **FR-026**: Engine pause, resume, stop and visibility changes MUST NOT create, destroy or alter camera records, bounds or active selection.
- **FR-027**: Engine disposal MUST dispose an attached camera manager once.
- **FR-028**: Diagnostics MUST expose camera count, identities in registration order, active identity, the latest operation and the latest failure without exposing mutable internals.
- **FR-029**: Reading diagnostics MUST be observational and MUST NOT change camera state.
- **FR-030**: Camera behavior MUST remain independent of rendering, physics, input, asset and scene subsystems.
- **FR-031**: All camera behavior MUST be verifiable with deterministic injected inputs and without a browser, wall-clock time, rendering surface or network access.
- **FR-032**: The subsystem MUST add no runtime dependencies and MUST NOT require a new installation step for validation.
- **FR-033**: Projection and inversion inputs MUST contain finite `x` and `y` values; non-finite coordinates MUST be rejected before a result is returned, with a stable code, phase and offending field.

### Key Entities *(include if feature involves data)*

- **Camera**: A registered record holding a world center, rotation, zoom and viewport size, owned by exactly one camera manager.
- **Camera Manager**: Owner that registers cameras, selects an active camera, applies bounds, resolves both projection directions, maps engine lifecycle and publishes diagnostics.
- **Viewport**: The finite positive width and height used to locate the projection center.
- **World Bounds**: An optional finite, axis-aligned rectangle that constrains the visible area.
- **Screen Point**: An immutable coordinate pair expressed in viewport space with the origin at the top-left, x increasing to the right and y increasing downward.
- **World Point**: An immutable coordinate pair expressed in world space using the same axis directions as transform management.
- **Operation Record**: Observable record of the latest attempted mutation or read with code, phase and field information.
- **Failure Record**: Observable record of the latest rejected operation retained for diagnostics.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of trials, each registered camera has deterministic defaults and distinct camera values remain isolated across at least 100 cameras.
- **SC-002**: Across 1,000 independent camera updates, 100% of unchanged fields and untouched cameras remain equal.
- **SC-003**: For 1,000 sampled world points, every world-to-screen projection matches the declared translate-rotate-scale-translate order.
- **SC-004**: For 1,000 sampled round trips, screen-to-world inversion returns the original world point within 1e-9 on both components in 100% of cases.
- **SC-005**: Repeated projection and inversion over unchanged camera state return equivalent snapshots in 100% of trials.
- **SC-006**: After any camera mutation, 100% of earlier returned points remain unchanged.
- **SC-007**: 100% of invalid values, invalid bounds, unknown targets, foreign targets and missing active cameras are rejected with a code, message, phase and offending field.
- **SC-008**: After every rejection, 100% of camera values, bounds and active selection remain equal to their pre-attempt state.
- **SC-009**: Across 1,000 camera operations and 10,000 projection or inversion reads, all outputs are correct and no camera state changes during reads.
- **SC-010**: After destroying the active camera, 100% of remaining cameras remain registered and the first in registration order becomes active.
- **SC-011**: Across 100 engine cycles of pause → resume → stop → start and visibility changes, all camera values, bounds and active selection remain equivalent in 100% of cases.
- **SC-012**: Diagnostics report correct counts, identities, active selection and latest outcomes in 100% of sampled states, including after disposal.
- **SC-013**: The camera layer adds zero runtime dependencies and validates in the existing Docker Compose environment without a new installation step.

## Assumptions

- The transform layer from feature 005 supplies world positions in the same coordinate convention used by camera projections; cameras project positions only and do not project transform rotation or scale.
- Screen coordinates use a top-left origin with x increasing right and y increasing down; camera world coordinates use the same axis directions as transform management.
- Camera rotation is measured in radians and follows the existing transform rotation convention, where positive rotation uses the same sine and cosine orientation.
- Zoom is a single finite positive scalar applied equally to both axes; negative zoom is rejected rather than interpreted as reflection.
- A camera may be registered from a stable entity identity or entity-like object; destroying that entity destroys the camera record.
- Operations remain available while the engine is paused because camera projection is not frame-driven in this increment.
- Bounds constrain the camera center by adjusting stored values when position, zoom, viewport or bounds change; rotation is ignored for bounds adjustment, and clearing bounds leaves stored values intact.
- The default viewport is a unit square so a fresh camera has neutral, deterministic framing until a real viewport size is supplied.
- Rendering integration, input-driven pan and zoom, animation, interpolation and camera following behavior are outside this increment.
- Validation uses the existing Docker Compose environment with no host Node.js installation and no new npm packages.
