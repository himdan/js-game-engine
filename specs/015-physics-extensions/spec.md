# Feature Specification: Physics Extensions

**Feature Branch**: `015-physics-extensions`
**Created**: 2026-12-03
**Status**: Draft
**Input**: User description: "Add point collision, collision layers/filtering, trigger areas, collision events through 012 EventManager when present, acceleration, gravity, friction, stable PhysicsError codes/diagnostics; preserve 008/009 step() and collision observation contracts. Polygon detection, spatial partitioning, and continuous collision detection remain out of scope."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Extend Physical Bodies and Deterministic Stepping (Priority: P1)

A developer configures acceleration, gravity, and friction on existing physics bodies and calls `step(delta)` to advance simulation deterministically. Existing 008/009 velocity and collision observation behavior remains unchanged for default values.

**Why this priority**: Physical movement is required for interactive 2D games and must be deterministic before adding collision filtering and events.

**Independent Test**: Configure bodies with new fields, step with fixed deltas, observe positions/velocities, and verify default behavior matches 008/009.

**Acceptance Scenarios**:

1. **Given** a body with acceleration, **When** `step(delta)` is called, **Then** velocity and position update according to the documented integration rule.
2. **Given** a global gravity vector and body gravity scale, **When** stepped, **Then** acceleration contribution is deterministic and documented.
3. **Given** friction, **When** stepped without other forces, **Then** velocity decays according to the documented formula and never reverses sign from friction alone.
4. **Given** no extended values configured, **When** stepped, **Then** 008/009 step and collision observation results remain unchanged.

---

### User Story 2 - Point Collision, Layers, and Trigger Areas (Priority: P1)

A developer detects point-inside-shape collisions, assigns collision layers with a mask/filter, and marks shapes as triggers that report overlap without physical response.

**Why this priority**: Point checks and filtering cover common gameplay needs (pickups, hit zones, sensors) without requiring new shape types.

**Independent Test**: Create rectangles/circles, query point collisions, apply layer masks, and verify trigger overlaps appear in observations/events without impulse response.

**Acceptance Scenarios**:

1. **Given** a point inside/outside a rectangle or circle, **When** a point collision query is made, **Then** results match the documented inclusive/exclusive boundary rule.
2. **Given** bodies on different layers, **When** collision detection runs, **Then** pairs are filtered according to layer/mask rules and results are deterministic.
3. **Given** a trigger area overlapping a body, **When** stepped, **Then** the overlap is reported as a collision observation/event but does not alter velocity or position.

---

### User Story 3 - Collision Events, Diagnostics, and Compatibility (Priority: P2)

A developer receives collision events through `engine.events` (012) when an EventManager is attached, reads frozen physics diagnostics, and relies on stable `PhysicsError` codes—all without changes to 008/009 observation contracts or `engine.info`.

**Why this priority**: Event-driven gameplay and observability build on 012; compatibility protects earlier features.

**Independent Test**: Attach a fake EventManager, generate collisions, verify event type/payload ordering, run without a manager to confirm no errors, and check diagnostics freeze/soak.

**Acceptance Scenarios**:

1. **Given** an attached EventManager, **When** a collision or trigger overlap occurs, **Then** a frozen event with documented type/payload is published in deterministic order.
2. **Given** no EventManager, **When** collisions occur, **Then** collision observation still works and no event-related error is thrown.
3. **Given** invalid layer/trigger/physics values, **When** configured, **Then** rejection is atomic with stable error code/field/phase.
4. **Given** existing 008/009 tests, **When** run, **Then** they pass unchanged and `engine.info` remains unchanged.

### Edge Cases

- **Delta edge cases**: non-finite or non-positive delta rejects with `INVALID_DELTA`; zero delta is a no-op only if documented as allowed by 008/009 contracts.
- **Gravity/acceleration stacking**: total acceleration is the documented sum of body acceleration, gravity contribution, and other forces.
- **Friction bounds**: friction coefficient must be finite >= 0; values > 1 allowed with documented damping behavior.
- **Layer masks**: layer and mask values are non-negative integers within documented bit width; invalid values reject atomically.
- **Point on boundary**: point exactly on a rectangle/circle boundary is considered colliding (inclusive rule).
- **Trigger pairs**: trigger vs trigger overlaps are reported but produce no response; trigger vs solid overlaps are reported without response.
- **Event ordering**: collision events are published after detection in stable pair order; if 012 queue is full, physics continues and a failure diagnostic is recorded.
- **Inactive entities (014)**: physics must not process inactive bodies when entity active state is available and opted into by integration; otherwise behavior follows 008/009.
- **Out of scope failures**: polygon, spatial partitioning, and CCD APIs are not provided; attempts to configure them reject as unknown fields.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST support per-body acceleration, gravity scale, and friction with documented defaults that preserve 008/009 behavior.
- **FR-002**: System MUST support global gravity configuration with deterministic application during `step(delta)`.
- **FR-003**: `step(delta)` MUST remain the authoritative simulation entry point and MUST preserve 008/009 collision observation contracts.
- **FR-004**: System MUST support point collision queries against rectangles and circles with a documented inclusive boundary rule.
- **FR-005**: System MUST support collision layers and filtering masks with stable, deterministic pair selection.
- **FR-006**: System MUST support trigger areas that produce collision observations/events without physical response.
- **FR-007**: System MUST publish frozen collision events through `engine.events` when an 012 EventManager is attached and MUST continue observation without one.
- **FR-008**: System MUST expose frozen, bounded physics diagnostics and stable `PhysicsError` codes with `code`, `message`, `details`, `phase`, and `field`.
- **FR-009**: System MUST reject invalid physics configuration atomically; no partial mutation of bodies, layer state, or diagnostics beyond failure records.
- **FR-010**: System MUST preserve `engine.info` and 008/009 APIs; public additions MUST be additive and dependency-free.
- **FR-011**: Polygon collision, spatial partitioning, broad-phase systems, and continuous collision detection MUST remain out of scope.
- **FR-012**: System MUST be testable headlessly in Docker with deterministic fakes and zero runtime dependencies.

### Key Entities *(include if feature involves data)*

- **PhysicsBody (extended)**: Existing 008/009 body plus `acceleration`, `gravityScale`, `friction`, `layer`, `mask`, and `trigger`.
- **PointQuery**: Frozen query result with point coordinates and matched body ids.
- **CollisionObservation**: Existing observation contract extended with trigger flag and layer pair; remains frozen.
- **CollisionEvent**: Frozen 012 event with type and payload documenting pair, point/overlap, and trigger status.
- **PhysicsDiagnosticsSnapshot**: Frozen operational read model.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Fixed-delta stepping is bit-for-bit reproducible across 1,000 repeated runs for identical configurations.
- **SC-002**: Point collision results match the documented boundary rule in 100% of boundary test cases.
- **SC-003**: Layer filtering excludes 100% of masked pairs in deterministic pair-order tests.
- **SC-004**: Trigger overlaps produce observations/events without any velocity or position change from response.
- **SC-005**: All 008/009 tests pass unchanged and collision event behavior works with and without 012 attachment.
- **SC-006**: Invalid configurations reject atomically with 100% stable error behavior and zero runtime dependencies in Docker validation.

## Assumptions

- Integration uses simple semi-implicit Euler updates with documented formulas; no advanced solver.
- Collision shapes remain rectangles, circles, and point queries; polygon support is a later feature.
- Layer/mask filtering applies to both broad observation and trigger detection; collision response honors the same filter.
- Collision events are informational; gameplay must not rely on them for physics response.
- Event publication failures do not corrupt physics state and are recorded in diagnostics.

## Scope

**In scope**: Physics body extensions, deterministic stepping, point queries, layers/masks, triggers, collision events via 012, errors/diagnostics, public exports, tests.

**Out of scope**: Polygon collision, spatial partitioning/broad-phase optimization, continuous collision detection, impulse solvers beyond existing 008/009 behavior, network physics, and changes to `engine.info`.
