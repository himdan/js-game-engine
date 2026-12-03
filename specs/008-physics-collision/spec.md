# Feature Specification: Physics and Collision

**Feature Branch**: `008-physics-collision`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Add a deterministic, dependency-free 2D physics and collision subsystem that registers opaque colliders, advances them by explicit fixed steps, observes overlaps and transitions through frozen snapshots, follows engine lifecycle and disposal, and publishes bounded diagnostics without coupling to rendering, input, assets, DOM, network or wall-clock time."

## User Scenarios & Testing *(mandatory)*

<!--
  IMPORTANT: User stories should be PRIORITIZED as user journeys ordered by importance.
  Each user story/journey must be INDEPENDENTLY TESTABLE - meaning if you implement just ONE of them,
  you should still have a viable MVP (Minimum Viable Product) that delivers value.

  Assign priorities (P1, P2, P3, etc.) to each story, where P1 is the most critical.
  Think of each story as a standalone slice of functionality that can be:
  - Developed independently
  - Tested independently
  - Deployed independently
  - Demonstrated to users independently
-->

### User Story 1 - Register and Inspect Colliders (Priority: P1)

A developer registers simple 2D colliders for game objects, gives each one a logical name and shape, and reads an immutable description of the current pose. The subsystem owns identity and lifecycle metadata; the developer owns the game object reference and any values placed in it.

**Why this priority**: Registration and reliable reads are the foundation for every other physics behavior. Without a stable, independently testable registry, motion and collision results cannot be trusted.

**Independent Test**: Register several rectangle and circle colliders, read them repeatedly, verify distinct identities in registration order and stable frozen descriptions, then reject duplicate, blank, malformed and foreign targets without changing any record.

**Acceptance Scenarios**:

1. **Given** an empty physics manager, **When** a developer registers two distinct colliders with an axis-aligned rectangle and a circle, **Then** each receives a distinct positive identity in registration order and reads as enabled with zero velocity.
2. **Given** a registered collider, **When** the developer reads it repeatedly, **Then** every read returns an equivalent frozen description and the internal record is never exposed.
3. **Given** a collider supplied with an opaque game object reference, **When** the developer mutates that reference, **Then** the physics layer neither copies, freezes nor interprets it.
4. **Given** an existing logical name, **When** the developer registers it again, **Then** the request is rejected with a stable error and no identity, record or state changes.
5. **Given** a collider registered with another manager or an unknown identity, **When** a developer targets it, **Then** the request is rejected with a stable error naming the offending field.

---

### User Story 2 - Advance Motion by Explicit Fixed Steps (Priority: P1)

A developer advances all enabled colliders by an explicit, positive time step. Motion is linear from the stored velocities, repeatable, and independent of browser timing, frame rate or scheduler hooks.

**Why this priority**: Deterministic fixed-step motion is the core physics guarantee and is required before collision transitions can be meaningfully interpreted.

**Independent Test**: Register colliders with known poses and velocities, advance them through a fixed sequence of steps, and verify exact final poses, unchanged earlier snapshots, identical results from a repeated sequence, and atomic rejection of invalid steps.

**Acceptance Scenarios**:

1. **Given** an enabled collider with a positive velocity, **When** the developer advances one fixed step, **Then** its position changes by the velocity multiplied by that step and its earlier snapshot remains unchanged.
2. **Given** two identical managers and the same registration and step sequence, **When** both sequences complete, **Then** every pose and collision observation is equal.
3. **Given** a step duration that is zero, negative, non-finite or absent, **When** the developer advances, **Then** the request is rejected with a stable error and no collider changes.
4. **Given** a disabled collider, **When** a step is advanced, **Then** its pose and velocity remain unchanged while enabled colliders continue to move.
5. **Given** a suspended manager, **When** the developer advances a valid step, **Then** the step is accepted and collider reads remain available.

---

### User Story 3 - Observe Collisions and Transitions (Priority: P1)

After each step, a developer reads which enabled colliders currently overlap and which pairs began or ended overlapping on that step. Results are frozen, ordered, deterministic and delivered only through state reads.

**Why this priority**: Collision observation is the primary value of the subsystem. It must be usable without callbacks, rendering or frame-driven delivery so game code can consume it in any order.

**Independent Test**: Register non-overlapping and overlapping rectangle/circle fixtures, advance steps, and verify exact current pairs and entry/exit transitions in identity order, including disabled and released colliders being excluded.

**Acceptance Scenarios**:

1. **Given** two enabled colliders whose shapes overlap, **When** a developer reads collisions, **Then** the pair appears once in ascending identity order.
2. **Given** two colliders that move into overlap during a step, **When** the developer reads the latest transition observation, **Then** the pair is reported as newly entered and appears in the current overlap set.
3. **Given** two colliders that move out of overlap during a step, **When** the developer reads the latest transition observation, **Then** the pair is reported as ended and no longer appears in the current overlap set.
4. **Given** a disabled or released collider, **When** collisions are read, **Then** it contributes no pair to current overlaps or transitions.
5. **Given** a rectangle and circle that only touch at an edge or tangent point, **When** collisions are read, **Then** they are not reported as overlapping.
6. **Given** a developer who reads collisions several times without advancing, **When** each read completes, **Then** the same immutable observation is returned and no operation is appended.

---

### User Story 4 - Release and Dispose Cleanly (Priority: P2)

A developer can release one collider or dispose the whole manager without stale updates reviving retired records. Already-read snapshots remain unchanged, and disposal is terminal and idempotent.

**Why this priority**: Explicit retirement prevents stale simulation state and makes long-running sessions safe. It is required before engine lifecycle integration can be trusted.

**Independent Test**: Move and settle a collider, release it, deliver late updates, dispose the manager with mixed records, and verify retired identities, ignored or rejected late work, readable diagnostics and no extra work on repeated disposal.

**Acceptance Scenarios**:

1. **Given** a collider in any state, **When** the developer releases it, **Then** it stops participating in steps and collisions, its dynamic fields are cleared, and its identity can never be reused.
2. **Given** a released collider, **When** a late update or collision query targets it, **Then** the operation is ignored or rejected without recreating a record or changing an earlier snapshot.
3. **Given** a manager with active, disabled and already-released colliders, **When** it is disposed, **Then** all active records are cleared, later mutations reject, and diagnostics remain readable.
4. **Given** an already disposed manager, **When** the developer disposes it again, **Then** no additional operation or state change occurs.
5. **Given** a new manager after disposal, **When** a collider is registered, **Then** the new manager starts from an empty registry and accepts the registration.

---

### User Story 5 - Follow Engine Lifecycle Without Coupling (Priority: P2)

A developer attaches one physics manager to the engine and its state follows engine initialization, start, pause, resume, stop, visibility changes and disposal. Collider data never changes because of lifecycle mapping alone, and an engine without physics behaves exactly as before.

**Why this priority**: Engine integration makes the subsystem usable in real projects while preserving the modular architecture. It must not alter the established lifecycle or leak into unrelated subsystems.

**Independent Test**: Attach a manager while the engine is created, cycle through every lifecycle and visibility transition, verify equivalent collider snapshots and readable state while paused, then dispose the engine and verify exactly one physics disposal in the documented order.

**Acceptance Scenarios**:

1. **Given** an engine in its created state, **When** a developer attaches a physics manager, **Then** the engine accepts it exactly once and exposes read-only access.
2. **Given** an attached manager, **When** the engine initializes, starts, pauses, resumes, stops or changes visibility, **Then** manager state maps deterministically and no collider value changes.
3. **Given** a paused or stopped manager, **When** the developer reads or updates colliders, **Then** the operation remains available.
4. **Given** an engine without an attached physics manager, **When** the full lifecycle runs, **Then** behavior and public engine information are unchanged from earlier engine versions.
5. **Given** an engine with physics and other subsystems attached, **When** the engine is disposed, **Then** physics is disposed exactly once in the documented order.

---

### User Story 6 - Observe Bounded Diagnostics (Priority: P3)

A developer inspects frozen diagnostics for manager state, active identities, latest step, latest collision counts, latest operation and latest rejection. Inspection is immutable, cached until an observable change, and remains available after disposal.

**Why this priority**: Diagnostics make physics behavior debuggable without instrumenting game code. It is lower priority because correct simulation and collision observation must exist first.

**Independent Test**: Register, step, settle, release and reject operations, read diagnostics after each change, verify exact ordered fields and deep freezing, verify repeated reads do not append operations, and confirm diagnostics remain readable after disposal.

**Acceptance Scenarios**:

1. **Given** mixed physics activity, **When** diagnostics are read, **Then** state, ordered identities, latest step number, collision counts, latest operation and latest failure are correct and frozen.
2. **Given** no observable change, **When** diagnostics are read repeatedly, **Then** the same snapshot object is returned and no operation sequence advances.
3. **Given** a rejected operation followed by successful operations, **When** diagnostics are read, **Then** the latest operation reflects the success while the latest rejection remains visible.
4. **Given** a disposed manager, **When** diagnostics are read, **Then** the terminal state and empty identity list remain readable and frozen.

---

### Edge Cases

- What happens when a step duration is missing, zero, negative, non-finite or supplied as a non-numeric value?
- How are shapes handled when position, velocity, size or radius values are non-finite?
- How does detection treat exact edge contact, tangent circles, duplicate positions and self-pairing?
- What happens when a collider is disabled, released or disposed while overlap existed on an earlier step?
- How are foreign handles, unknown identities, malformed targets and duplicate logical names rejected?
- What happens when a caller mutates an opaque owner reference after registration?
- How are earlier snapshots and collision observations affected by later motion, release and disposal?
- How are diagnostics and engine information affected by reads, rejections and repeated disposal?

## Requirements *(mandatory)*

<!--
  ACTION REQUIRED: The content in this section represents placeholders.
  Fill them out with the right functional requirements.
-->

### Functional Requirements

- **FR-001**: The system MUST register a collider from a logical name, an opaque developer-owned reference and a complete two-dimensional shape description.
- **FR-002**: Every registered collider MUST receive a manager-scoped positive integer identity that increases with registration order and is never reused.
- **FR-003**: Initial shapes MUST be limited to axis-aligned rectangles with positive width and height and circles with positive radius; rotated shapes, polygons and three-dimensional volumes MUST be rejected or excluded from this increment.
- **FR-004**: A new collider MUST start enabled, with zero velocity and the exact developer-supplied pose.
- **FR-005**: Opaque developer-owned references MUST NOT be copied, frozen or interpreted; numeric poses, velocities and shape values become manager-owned metadata only after validation.
- **FR-006**: Internal collider records MUST never be returned directly; reads MUST produce immutable manager-owned descriptions.
- **FR-007**: Collider descriptions MUST expose identity, name, opaque owner reference, shape, pose, velocity and enabled state in a stable order.
- **FR-008**: Duplicate active logical names MUST be rejected atomically.
- **FR-009**: Targets MUST be manager-issued handles or positive integer identities owned by the receiving manager; malformed, foreign, unknown, released and disposal-destroyed targets MUST be rejected with distinct stable codes.
- **FR-010**: A developer MUST be able to update pose, velocity, shape and enabled state explicitly, and each accepted update MUST apply only to the targeted collider.
- **FR-011**: Simulation MUST advance only through an explicit, positive, finite fixed step; no wall-clock, browser timer, frame count or implicit step MAY be used.
- **FR-012**: Advancing by one step MUST linearly integrate every enabled collider from its stored velocity and step duration.
- **FR-013**: The same registrations, updates and step sequence MUST produce identical poses, overlap sets and transition observations on every run.
- **FR-014**: An invalid step MUST be rejected before any collider changes, and the rejection MUST be observable in diagnostics.
- **FR-015**: A disabled collider MUST remain readable but MUST NOT move or participate in current overlap or transition observations.
- **FR-016**: Current overlap observations MUST reflect the stored poses at read time and MUST include every pair of enabled colliders with positive overlap.
- **FR-017**: Overlap pairs MUST be unique, exclude self-pairing and be ordered by ascending collider identity.
- **FR-018**: Transition observations MUST identify pairs that entered and exited overlap during the most recent step and MUST use the same deterministic pair ordering.
- **FR-019**: Rectangle-rectangle, circle-circle and rectangle-circle overlap rules MUST be exact for their supported shapes, and edge or tangent contact MUST NOT count as overlap.
- **FR-020**: A collision observation MUST be immutable, MUST be produced on demand and MUST NOT deliver results through callbacks, promises, observers or another separate signal.
- **FR-021**: Repeated reads of an unchanged collider or collision observation MUST be equivalent and MUST NOT expose mutable internal records.
- **FR-022**: Later motion, updates, release and disposal MUST NOT mutate earlier descriptions or collision observations already returned to the developer.
- **FR-023**: The manager MUST expose detached, active, suspended and disposed states, with disposed terminal and repeated disposal idempotent.
- **FR-024**: Collider reads, diagnostics and explicit updates MUST remain available while the manager is suspended.
- **FR-025**: Releasing a collider MUST remove it from active tracking, retire its identity, clear its dynamic fields and prevent later movement or collision participation.
- **FR-026**: Late updates or collision queries for released, unknown or already-settled targets MUST NOT recreate records or change earlier descriptions.
- **FR-027**: Disposal MUST clear all active records, reject later mutations except repeated disposal, and leave diagnostics readable.
- **FR-028**: All rejections MUST throw a stable error carrying a code, message, phase, field and immutable details.
- **FR-029**: Rejected operations MUST leave identities, records, poses, velocities, shapes, enabled state, overlap sets, transition observations and operation history unchanged except for the rejection record itself.
- **FR-030**: Diagnostics MUST expose manager state, active count, ordered active identities, latest step number, latest current-pair count, latest transition counts, latest operation and latest failure.
- **FR-031**: Diagnostic fields MUST appear in a documented order and nested diagnostic records MUST be deeply frozen.
- **FR-032**: Diagnostics MUST be cached and MUST change only after an observable operation; reads MUST NOT append operations or change any collider value.
- **FR-033**: An engine MUST accept at most one physics manager while created and MUST expose it through a read-only accessor.
- **FR-034**: Engine initialization MUST attach the manager, start and resume MUST activate it, pause, stop and hidden visibility MUST suspend it, and engine disposal MUST dispose it once in the documented order.
- **FR-035**: Engine lifecycle mapping MUST NOT mutate collider values, and an engine without physics MUST keep its previous public information and behavior.
- **FR-036**: No physics operation MAY install a game-loop hook or require renderer, scene, input, asset, DOM, network or wall-clock access.
- **FR-037**: The public surface MUST expose the physics manager, collider handle, state vocabularies, error type, stable error codes, diagnostics type and deterministic collision fixtures for testing.
- **FR-038**: The runtime MUST remain dependency-free and MUST use only built-in language facilities.

### Key Entities *(include if feature involves data)*

- **Collider**: Manager-owned record for one supported two-dimensional shape, with identity, logical name, opaque developer reference, shape, pose, velocity, enabled state and current state.
- **ColliderHandle**: Immutable manager-issued identity and name with a hidden link to its issuing manager.
- **ColliderDescription**: Frozen on-demand view of one collider that copies manager-owned metadata but preserves opaque developer references.
- **CollisionPair**: Ordered pair of collider identities that currently overlap.
- **CollisionObservation**: Frozen on-demand view of current pairs plus entered and exited pairs from the most recent step.
- **OperationRecord**: Frozen record of the most recent accepted or rejected manager operation.
- **FailureRecord**: Frozen manager-owned detail for the most recent rejection.
- **DiagnosticsSnapshot**: Frozen on-demand view of manager health, identities, step and collision counts, latest operation and latest failure.

## Success Criteria *(mandatory)*

<!--
  ACTION REQUIRED: Define measurable success criteria.
  These must be technology-agnostic and measurable.
-->

### Measurable Outcomes

- **SC-001**: A run with 1,000 colliders, 1,000 fixed steps, 10,000 state or diagnostics reads and 100 lifecycle cycles completes with correct final poses, overlap sets and transition observations.
- **SC-002**: Mean read handoff across 10,000 collider, collision and diagnostics reads remains below 0.167 ms (1 percent of a 16.67 ms frame budget).
- **SC-003**: Two independent runs of the same registration, update and step sequence produce 100% identical pose, overlap and transition results.
- **SC-004**: A deterministic matrix of rectangle, circle and mixed-shape overlap fixtures produces 100% expected results, including non-overlap for edge and tangent contact.
- **SC-005**: After every rejection, 100% of collider records, poses, velocities, shapes, enabled states and identities equal their pre-attempt values.
- **SC-006**: After every release or disposal, 100% of late updates fail to recreate records or change earlier descriptions.
- **SC-007**: In 100 lifecycle cycles, 100% of collider descriptions remain equivalent across initialize, start, pause, resume, stop and visibility transitions.
- **SC-008**: Diagnostics expose the documented ordered fields in 100% of samples, with nested records frozen and unchanged by inspection.
- **SC-009**: An engine without an attached physics manager produces identical public lifecycle information and behavior in 100% of sampled operations.
- **SC-010**: Runtime validation confirms zero declared dependencies and zero physics imports from renderer, scene, input, asset, DOM, network or browser modules.

## Assumptions

<!--
  ACTION REQUIRED: The content in this section represents placeholders.
  Fill them out with the right assumptions based on reasonable defaults
  chosen when the feature description did not specify certain details.
-->

- Developers target two-dimensional 2D games and supply their own game object references; the physics layer never owns game objects.
- The first increment supports axis-aligned rectangles and circles only. Rotation, polygons, convex hulls and three-dimensional volumes are out of scope.
- Motion is linear integration of developer-supplied velocity. Forces, gravity, friction, restitution, constraints and automatic collision response are out of scope.
- Developers supply fixed step durations explicitly. No wall-clock, animation frame counter or browser timer participates in simulation.
- Collision outcomes are observed through immutable reads, following the established state-only completion pattern; callbacks and observers are out of scope.
- Edge and tangent contact are treated as non-overlap because a positive intersection area or distance is required.
- Engine disposal order places physics after assets and before the renderer and input subsystems.
- Docker Compose remains the only required validation environment; host Node.js installation and npm dependency installation are not required.
