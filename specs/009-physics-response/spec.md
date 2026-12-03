# Feature Specification: Physics Response

**Feature Branch**: `009-physics-response`

**Created**: 2026-12-01

**Status**: Draft

**Input**: User description: "Add deterministic physics response for 2D colliders: mass, restitution, impulse resolution, velocity changes on collision, static/kinematic/dynamic bodies, while preserving explicit fixed-step simulation, frozen observations, lifecycle/diagnostics contracts, and zero runtime dependencies"

## Clarifications

### Session 2026-12-01

- Q: When two colliding bodies have different restitution values, which single restitution value should the physics response use for that collision? → A: Use the lower restitution of the two bodies.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Configure Physical Body Properties (Priority: P1)

A developer registers or updates colliders with physical response properties so each collider can behave as static, kinematic, or dynamic. Dynamic bodies have mass and restitution, static bodies do not move from response, and kinematic bodies move only through explicit developer updates.

**Why this priority**: Response cannot be computed without stable, validated body properties. This is the foundation for all collision resolution behavior.

**Independent Test**: Register colliders with default and explicit body types, mass, and restitution; read frozen snapshots; update properties; verify stable defaults, validation, and atomic rejection without mutating existing records.

**Acceptance Scenarios**:

1. **Given** a new collider registered without response options, **When** the developer reads its state, **Then** it has deterministic default response properties that preserve existing motion-only behavior.
2. **Given** a collider registered as dynamic with finite positive mass and restitution in the allowed range, **When** the developer reads it, **Then** the frozen snapshot exposes the configured body type, mass, restitution, and response participation.
3. **Given** an invalid body type, non-finite or non-positive mass for a dynamic body, or out-of-range restitution, **When** the developer registers or updates the collider, **Then** the request is rejected with a stable error and no existing collider changes.
4. **Given** a static or kinematic collider, **When** a fixed step advances, **Then** collision response never changes its pose or velocity except through explicit developer updates or integration rules defined for kinematic motion.

---

### User Story 2 - Resolve Collisions Deterministically (Priority: P1)

A developer advances overlapping or colliding dynamic bodies by explicit fixed steps and observes deterministic velocity and position response. The same inputs produce the same response outcomes on every run.

**Why this priority**: Deterministic collision response is the core value of this feature and must be reliable before integration polish.

**Independent Test**: Create controlled two-body and multi-body fixtures, advance fixed steps, and verify exact or contract-defined deterministic velocities, positions, overlap resolution, and unchanged behavior for invalid/rejected operations.

**Acceptance Scenarios**:

1. **Given** two dynamic bodies moving into overlap during a fixed step, **When** the step completes, **Then** their velocities and/or positions are adjusted by deterministic response rules and the result is observable through state reads.
2. **Given** a dynamic body colliding with a static body, **When** the step completes, **Then** only the dynamic body's response changes and the static body remains unchanged.
3. **Given** identical registration, property, update, and step sequences, **When** run repeatedly, **Then** every resulting snapshot and collision observation is identical.
4. **Given** a disabled or released collider, **When** response is computed, **Then** it does not participate in impulse resolution or response-driven movement.

---

### User Story 3 - Observe Response Outcomes Without Callbacks (Priority: P2)

A developer can inspect collision observations and collider snapshots after a step to understand what collided and how bodies were affected, using frozen read-only data and no callback/promise/observer delivery.

**Why this priority**: Developers need observable results for gameplay and debugging, but observation builds on the core response computation.

**Independent Test**: Step through collision scenarios and verify collision observations remain frozen, deterministic, and compatible with existing fields while exposing any documented response metadata; repeated reads return equivalent/cached data as defined by contracts.

**Acceptance Scenarios**:

1. **Given** a step that causes collisions, **When** the developer reads collisions, **Then** the observation remains frozen, ordered, and includes the documented overlap/transition information.
2. **Given** a step with no response changes, **When** the developer reads diagnostics and observations repeatedly, **Then** reads remain observational and do not append operations.
3. **Given** earlier snapshots or observations, **When** later steps resolve collisions, **Then** earlier returned objects remain unchanged.

---

### User Story 4 - Preserve Lifecycle, Safety, and Diagnostics Contracts (Priority: P2)

A developer uses physics response within existing engine lifecycle and manager contracts. Invalid operations are atomic, disposal/release remain safe, and diagnostics remain bounded, frozen, and readable.

**Why this priority**: Response must not regress existing engine integration, safety, or observability guarantees.

**Independent Test**: Run lifecycle cycles, invalid operations, release/disposal, and diagnostics reads; verify unchanged engine behavior without physics, no `engine.info` changes, stable errors, and readable diagnostics after disposal.

**Acceptance Scenarios**:

1. **Given** an attached physics manager through engine lifecycle transitions, **When** pause/resume/stop/visibility changes occur, **Then** body properties and simulation state remain unchanged by lifecycle mapping alone.
2. **Given** an invalid response property update or invalid step, **When** the operation is rejected, **Then** all collider state remains unchanged except documented rejection/failure records.
3. **Given** a disposed manager, **When** diagnostics are read, **Then** they remain readable and frozen; mutating operations reject with stable disposed-manager errors.

---

### Edge Cases

- What happens when mass is zero, negative, infinite, NaN, or extremely large?
- How does restitution outside 0..1 behave?
- When bodies have different restitution values, which value is used? The lower restitution of the pair is used.
- How are static-static, static-kinematic, kinematic-kinematic, and disabled pairs handled?
- What happens when multiple contacts/pairs occur in the same step?
- How is penetration resolved when bodies are already overlapping before a step?
- What happens when a response would produce non-finite velocity or position?
- How are existing 008 collision observation fields preserved when response metadata is added?
- What happens when setShape/setPose/setVelocity/setEnabled changes a body between steps?
- How does release/disposal interact with bodies involved in the latest response?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST allow colliders to have deterministic physical response properties, including body type, mass, and restitution.
- **FR-002**: System MUST support at least `static`, `kinematic`, and `dynamic` body types with documented behavior.
- **FR-003**: Dynamic bodies MUST require finite mass greater than zero; static and kinematic bodies MUST have documented mass handling that prevents invalid dynamic response.
- **FR-004**: Restitution MUST be a finite number within the documented inclusive range and MUST default deterministically.
- **FR-005**: Existing collider registration MUST remain backward compatible; omitted response options MUST default to `KINEMATIC` body type, mass `1`, and restitution `0`, preserving 008 motion and collision-observation behavior for colliders that do not opt into dynamic response.
- **FR-006**: System MUST validate all response-related inputs before mutation and reject invalid values with stable error codes, phases, fields, and immutable details.
- **FR-007**: Collision response MUST be computed only during explicit fixed `step(delta)` calls and MUST NOT depend on wall-clock time, frame rate, DOM, rendering, network, or randomness.
- **FR-008**: Dynamic-dynamic and dynamic-static collisions MUST produce deterministic impulse-based velocity changes according to documented rules. When two bodies have different restitution values, the collision MUST use the lower restitution of the pair.
- **FR-009**: Static bodies MUST NOT be moved or have velocity changed by collision response.
- **FR-010**: Kinematic bodies MUST NOT be moved by collision response; their motion is controlled only by explicit updates/integration rules defined by the contract.
- **FR-011**: Disabled, released, or destroyed colliders MUST NOT participate in collision response.
- **FR-012**: Response resolution MUST be deterministic for identical inputs, including pair ordering and multi-pair steps.
- **FR-013**: The system MUST prevent or safely handle non-finite response outputs; invalid/non-finite resulting state MUST NOT be silently committed.
- **FR-014**: Existing collision observation fields and ordering MUST remain unchanged. This increment MUST NOT add response metadata to collision observations; collider snapshots expose response properties as documented additive frozen fields, and any future additive observation metadata MUST be appended, documented, and frozen.
- **FR-015**: Collider snapshots MUST expose response properties in a documented, stable, frozen shape.
- **FR-016**: Diagnostics MUST remain bounded, frozen, and observational; any new diagnostics fields MUST be documented and deterministic.
- **FR-017**: Release, disposal, and lifecycle behavior MUST preserve existing safety guarantees, including identity retirement, terminal disposal, idempotent repeated disposal, and readable diagnostics after disposal.
- **FR-018**: Rejected operations MUST be atomic: no collider pose, velocity, shape, enabled state, response property, observation cache, or operation history may change except documented rejection/failure records.
- **FR-019**: The engine integration contract MUST remain unchanged at the public lifecycle boundary, except documented additive physics behavior; `engine.info` MUST remain unchanged.
- **FR-020**: The feature MUST be testable without browser, network, DOM, rendering, or wall-clock dependencies, and MUST add no runtime dependencies.

### Key Entities *(include if feature involves data)*

- **BodyProperties**: Manager-owned response metadata for a collider: body type, mass, restitution, and derived response participation rules.
- **ResponseResult**: Deterministic outcome of resolving one collision pair during a step, including participating identities and applied velocity/position adjustments as defined by contract.
- **ColliderSnapshot**: Existing frozen collider read model extended with documented response properties.
- **CollisionObservation**: Existing frozen observation model preserving current/entered/exited pair data and any documented response metadata.
- **PhysicsDiagnosticsSnapshot**: Existing frozen diagnostics model with any documented response-related counters/fields.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In deterministic fixtures covering static/dynamic/kinematic pairs, 100% of expected post-step velocities and positions match the documented results across repeated runs.
- **SC-002**: Existing 008 collision detection, lifecycle, release/disposal, and diagnostics scenarios continue to pass without behavioral regressions outside documented additive response fields.
- **SC-003**: For 1,000 colliders and 1,000 fixed steps including response resolution, the system completes with deterministic results and no non-finite state values.
- **SC-004**: 100% of invalid response inputs are rejected atomically with stable error code, phase, field, and frozen details.
- **SC-005**: Diagnostics and observation reads remain observational: 10,000 repeated reads cause no operation-history growth and return frozen data per contract.
- **SC-006**: A project with no physics manager attached behaves identically to pre-009 engine behavior in lifecycle and public engine information.

## Assumptions

- The feature extends the existing 008 physics subsystem rather than introducing a second physics manager.
- The first response increment uses simple 2D impulse resolution for axis-aligned rectangle and circle colliders already supported by 008.
- Rotation, angular velocity, torque, friction, joints, constraints, continuous collision detection, and broadphase optimization beyond deterministic correctness are out of scope unless specified later.
- Kinematic bodies may be integrated by explicit velocity/step rules but are not affected by collision impulses.
- Existing snapshot/observation field order remains stable; additive fields, if needed, are appended in documented order in contracts/data model.
- Docker Compose remains the only required validation environment; runtime remains dependency-free.