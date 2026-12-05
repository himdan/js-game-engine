# Feature Specification: Entity Activation

**Feature Branch**: `014-entity-activation`
**Created**: 2026-12-03
**Status**: Draft
**Input**: User description: "Add explicit active/inactive state to entities via EntityManager.setActive/isActive and frozen snapshots with lifecycle-safe semantics and stable EntityError/diagnostics; preserve 004 contracts."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Activate and Deactivate Entities (Priority: P1)

A developer explicitly deactivates and reactivates entities at runtime so gameplay can suspend behavior without destroying or recreating them. `EntityManager.setActive(id, boolean)` and `isActive(id)` are the public controls, and active state is observable in frozen entity snapshots.

**Why this priority**: Activation is a Phase 3 scene/entity requirement and is needed by later physics triggers, animation, and editor tooling.

**Independent Test**: Create entities, toggle active state, read snapshots and `isActive`, and verify component/transform state is preserved across transitions.

**Acceptance Scenarios**:

1. **Given** a newly created active entity, **When** `setActive(id, false)` is called, **Then** `isActive(id)` returns `false` and its snapshot reports inactive.
2. **Given** a deactivated entity with components and transform values, **When** reactivated, **Then** all prior state is preserved exactly.
3. **Given** an invalid id, **When** `setActive`/`isActive` is called, **Then** a stable `EntityError` is thrown with documented code and phase.
4. **Given** repeated identical `setActive` calls, **When** executed, **Then** the operation is idempotent and produces no duplicate state changes.

---

### User Story 2 - Lifecycle-Safe Semantics (Priority: P1)

A developer relies on activation behaving consistently through scene transitions, entity destruction, and engine pause/resume/dispose: inactive entities are not unexpectedly reactivated, and destroyed entities cannot be activated.

**Why this priority**: Lifecycle-safe behavior prevents subtle gameplay bugs when scenes swap or the engine stops.

**Independent Test**: Drive scene/engine lifecycle with active and inactive entities and verify state retention, destruction rejection, and disposal behavior.

**Acceptance Scenarios**:

1. **Given** an inactive entity in a scene, **When** the scene is suspended/resumed, **Then** the entity remains inactive unless explicitly changed.
2. **Given** a destroyed entity id, **When** `setActive` is called, **Then** rejection is atomic with `ENTITY_DESTROYED` and no state changes occur.
3. **Given** engine disposal, **When** activation operations are attempted, **Then** stable lifecycle errors are thrown and diagnostics remain readable.

---

### User Story 3 - Diagnostics, Snapshots, and Compatibility (Priority: P2)

A developer reads frozen entity diagnostics and activation snapshots without changing existing 004 entity/component contracts or `engine.info`.

**Why this priority**: Observability and backward compatibility are required for a stable engine core.

**Independent Test**: Read diagnostics repeatedly, verify frozen snapshots and public exports, and run existing 004 entity tests unchanged.

**Acceptance Scenarios**:

1. **Given** repeated diagnostics reads, **When** read many times, **Then** snapshots are frozen and no entity state changes.
2. **Given** existing 004 entity/component tests, **When** run, **Then** they pass without modification.
3. **Given** public entry point, **When** imported, **Then** activation helpers/errors are exported while existing exports remain stable.

### Edge Cases

- **Default state**: new entities are active; no opt-in required.
- **Non-boolean value**: `setActive` requires a strict boolean; `null`, numbers, and strings reject atomically.
- **Parent/child hierarchy**: activating or deactivating a parent does not implicitly change child active state; each entity is independent unless a later feature defines inheritance.
- **Destroyed vs missing**: destroy and unknown ids have distinct stable error codes.
- **Foreign entity**: entity ids from another manager reject with `FOREIGN_ENTITY`.
- **Component updates while inactive**: allowed and stored; systems decide whether to process inactive entities.
- **Diagnostics after dispose**: readable; mutations reject.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: EntityManager MUST expose `setActive(id, active)` accepting only a strict boolean.
- **FR-002**: EntityManager MUST expose `isActive(id)` returning the current active state for a live entity.
- **FR-003**: Every entity MUST have active state with default `true` for new entities.
- **FR-004**: Entity snapshots MUST include frozen `active` state without removing existing 004 snapshot fields.
- **FR-005**: Activation transitions MUST preserve components, transforms, parent-child links, and identity.
- **FR-006**: Invalid targets, destroyed entities, foreign entities, non-boolean values, and disposed managers MUST reject atomically with stable `EntityError` codes.
- **FR-007**: Entity diagnostics MUST be frozen, bounded, and observational, including activation operation/failure records.
- **FR-008**: All 004 entity/component/scene contracts and `engine.info` MUST remain unchanged.
- **FR-009**: Public exports MUST be additive; no runtime dependencies may be added.
- **FR-010**: Repeated identical `setActive` calls MUST be idempotent with no duplicated side effects.

### Key Entities *(include if feature involves data)*

- **Entity**: Existing 004 entity extended with `active` boolean state.
- **EntitySnapshot (frozen)**: Existing fields plus `active`.
- **EntityDiagnosticsSnapshot**: Frozen observational read model including activation records.
- **EntityError**: Stable codes for activation failures.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of activation transitions preserve all other entity state in deterministic tests.
- **SC-002**: Invalid activation operations reject atomically with 100% stable code/phase/field behavior.
- **SC-003**: Existing 004 entity tests pass unchanged after the feature.
- **SC-004**: Snapshots and diagnostics remain frozen across 10,000 repeated reads with no state mutation.
- **SC-005**: Feature adds zero runtime dependencies and validates in Docker-only test runs.

## Assumptions

- Active state is a per-entity flag; no implicit hierarchy propagation is added.
- Systems (physics, rendering, animation) decide how to honor inactive state in their own features.
- Scene lifecycle retains entity records; destruction is explicit.
- Diagnostics are exposed through entity manager surfaces, never `engine.info`.

## Scope

**In scope**: `src/entity/*` activation state, validation, errors, snapshots, diagnostics, exports, tests.

**Out of scope**: Changing 004 component APIs, automatic system filtering rules, visibility changes (013 renderable `visible` is separate), entity hierarchy propagation, and persistence.
