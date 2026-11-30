# Feature Specification: Entity and Component System

**Feature Branch**: `004-entity-component-system`

**Created**: 2026-11-29

**Status**: Draft

**Input**: User description: "Entity/Component system — opaque entities with attached components and deterministic queries; no game-specific behavior in core, as the next part of the 2D engine foundation."

## Clarifications

### Session 2026-11-29

- Q: What counts as valid component data when a developer attaches a component? → A: Only non-null objects are accepted; primitives, null and undefined are rejected with a stable error naming the value field.
- Q: What happens when code reads or removes a component that an entity does not have? → A: Both are rejected with the same stable UNKNOWN_COMPONENT error naming the entity identity and component name.
- Q: How is a component released when it is replaced, removed or its entity is destroyed? → A: If the component value exposes a `release()` or `dispose()` method it is called exactly once; plain data needs no callback, and a callback failure is contained and recorded without blocking other releases.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Create and Identify Entities (Priority: P1)

A game developer needs to create identifiable game objects without inheriting from an
engine-specific base class, and needs a reliable way to refer to each object later. The
entity manager provides creation, listing and destruction with identities that stay
meaningful for the lifetime of the manager.

**Why this priority**: Stable identity is the minimum useful slice; every later feature
that refers to game objects depends on it.

**Independent Test**: Create several entities through a manager, record each identity,
list the entities, destroy one, and verify the remaining identities are unchanged and the
destroyed identity can no longer be resolved.

**Acceptance Scenarios**:

1. **Given** an empty entity manager, **When** a developer creates an entity, **Then** it receives a unique identity and appears in the manager's listing.
2. **Given** several created entities, **When** each identity is inspected, **Then** no two entities share an identity.
3. **Given** a destroyed entity, **When** another entity is created, **Then** the destroyed identity is never reused.
4. **Given** a request to resolve an identity that was never created, **When** the request is made, **Then** it is rejected with an actionable error naming the identity.
5. **Given** an entity that has been destroyed, **When** any further operation targets it, **Then** the operation is rejected without changing other entities.

---

### User Story 2 - Compose Entities From Components (Priority: P1)

A game developer needs to attach reusable data to an entity by composition, so a game
object can be assembled from independent parts such as position, velocity or health
without the engine defining what those parts mean. Each entity holds at most one part of
each named kind, and that part can be read, replaced or removed.

**Why this priority**: Composition is the core value of an entity/component architecture;
without it, entities are only identifiers.

**Independent Test**: Create an entity, attach two differently named components, read
them back, replace one, remove the other, and verify the entity's composition at each step
and that another entity is unaffected.

**Acceptance Scenarios**:

1. **Given** an entity with no components, **When** a named component is attached, **Then** it can be read back by the same name.
2. **Given** an entity that already has a component of a given kind, **When** another component of that kind is attached, **Then** the existing one is replaced and validation of the replacement happens before any change.
3. **Given** an entity with several components, **When** one component is removed, **Then** the others remain readable and the removed one can no longer be resolved.
4. **Given** a request for a component the entity does not have, **When** the request is made, **Then** it is rejected with a stable error naming the entity and component, whether the request is a read or a removal.
5. **Given** two entities, **When** a component is attached to one, **Then** the other entity's components are unchanged.

---

### User Story 3 - Query Entities By Composition (Priority: P1)

A game developer needs to find every entity that has a particular combination of
components, so game behavior can be written once and applied to all matching objects.
Query results follow a stable order so behavior is reproducible and testable.

**Why this priority**: Deterministic queries turn composition into usable game logic;
unordered or inconsistent results cause nondeterministic behavior.

**Independent Test**: Create several entities with overlapping component sets, query for
a required set, query for a set that matches nothing, and verify results are complete,
contain only matches, and appear in a stable order across repeated queries.

**Acceptance Scenarios**:

1. **Given** several entities with different components, **When** a query requires one component kind, **Then** every entity with that kind is returned and no other entity is.
2. **Given** a query requiring several component kinds, **When** results are returned, **Then** every returned entity has all required kinds.
3. **Given** an empty manager or an unmatched requirement, **When** a query runs, **Then** it returns no entities and reports an error only for an invalid query, not for an empty result.
4. **Given** unchanged composition, **When** the same query runs repeatedly, **Then** results appear in the same order each time.
5. **Given** a component attached or removed after a query, **When** the query runs again, **Then** results reflect the current composition.

---

### User Story 4 - Reject Invalid Operations With Actionable Errors (Priority: P2)

A game developer needs clear feedback when an entity or component operation is invalid,
so mistakes are found at the point of misuse. Errors identify the operation, the offending
entity or component name, and the reason, and rejected operations leave state unchanged.

**Why this priority**: A small, stable error vocabulary makes the subsystem safe to use
without reading internals and makes failures easy to assert in tests.

**Independent Test**: Attempt invalid entity identities, empty or duplicate component
names, invalid component data, operations on destroyed entities and operations on a
disposed manager. Verify each is rejected with a stable code, a readable message and the
relevant name or field, and that no composition or registry state changed.

**Acceptance Scenarios**:

1. **Given** an empty or invalid component name, **When** attachment is attempted, **Then** it is rejected naming the invalid field.
2. **Given** an unknown entity identity or a destroyed entity, **When** an operation targets it, **Then** it is rejected with a stable reason and no other entity changes.
3. **Given** invalid component data, **When** attachment is attempted, **Then** the entity is left exactly as it was before the attempt.
4. **Given** a disposed entity manager, **When** any mutating operation is attempted, **Then** it is rejected and no operation succeeds.
5. **Given** a rejected operation, **When** diagnostics are inspected, **Then** the rejection and its reason are observable.

---

### User Story 5 - Keep Lifecycle and Disposal Explicit (Priority: P2)

A game developer needs entity lifetime to be controlled explicitly, so retiring a game
object or shutting down a game releases its parts exactly once and does not silently
affect other objects. Pausing a game must not change which entities exist.

**Why this priority**: Leaked entities or components accumulate across scenes and long
sessions; explicit ownership prevents stale state from affecting later games.

**Independent Test**: Create entities and attach components, destroy one entity, dispose
the whole manager, and verify each component is released exactly once, the remaining
entities are untouched by the single destruction, and no later operation succeeds. Verify
pausing and resuming the engine leaves entity composition unchanged.

**Acceptance Scenarios**:

1. **Given** several entities, **When** one is destroyed, **Then** only that entity and its components are released.
2. **Given** an entity with components, **When** the entity is destroyed, **Then** each attached component is released exactly once and a later destruction attempt is rejected.
3. **Given** a manager with several entities, **When** the manager is disposed, **Then** every entity and component is released exactly once and the manager reports a disposed state.
4. **Given** a running game with entities, **When** the engine pauses and resumes, **Then** the same entities and components are present and unchanged.
5. **Given** a disposed manager, **When** a fresh manager is created, **Then** it starts empty with no entities and can create new identities.

---

### User Story 6 - Observe Entity State Through Diagnostics (Priority: P3)

A game developer needs to inspect how many entities exist, what composition they have,
and what the last operation did, so integration problems can be verified without adding
instrumentation to game code.

**Why this priority**: Observability makes composition and lifecycle behavior assertable
in tests and understandable during development.

**Independent Test**: Create and destroy entities, attach and remove components, induce a
rejected operation, then inspect diagnostics at each point. Verify counts and the latest
operation outcome are observable, change only when state changes, and remain readable
after disposal.

**Acceptance Scenarios**:

1. **Given** a new manager, **When** diagnostics are inspected, **Then** zero entities are reported.
2. **Given** several created entities, **When** diagnostics are inspected, **Then** the entity count and identities are observable.
3. **Given** an attached or removed component, **When** diagnostics are inspected, **Then** the latest composition operation and its target are observable.
4. **Given** a rejected operation, **When** diagnostics are inspected, **Then** the rejection code, phase and offending field are observable.
5. **Given** a disposed manager, **When** diagnostics are inspected, **Then** disposal is observable and no live entities are reported.

---

### Edge Cases

- Creating an entity after another was destroyed must never reuse the destroyed identity.
- Attaching a component with an invalid name or invalid data must not partially change the entity.
- Replacing a component must validate the replacement before the previous value is released.
- Removing a component that is absent must be rejected without changing the entity.
- A query with no matching entities is a successful empty result; a query with an invalid requirement is rejected.
- Query results must not expose internal mutable registries and must reflect later composition changes only on a new query.
- Destroying an entity twice, or operating on an entity owned by a different manager, must be rejected without affecting either manager.
- Engine pause, stop and resume must not create, destroy or alter entities; disposal is the only release path.
- A failure from an optional component release callback must be contained, must not prevent other components or entities from being released, and must be observable.
- Validation must not depend on wall-clock time, a browser, a rendering surface or network access.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST allow a developer to create an entity through a manager and receive a unique identity that is never reused within that manager.
- **FR-002**: The system MUST allow all live entity identities to be listed in a stable order and MUST NOT list destroyed or disposed entities as live.
- **FR-003**: An entity MUST be an opaque container whose behavior comes only from developer-supplied components; the engine core MUST NOT define game-specific components.
- **FR-004**: The system MUST allow a named component to be attached to an entity, read back by name, replaced by a later attachment of the same name, and removed by name.
- **FR-005**: Every entity MUST hold at most one component per name, and attaching a component of an existing name MUST replace the earlier value as one atomic operation.
- **FR-006**: Component names MUST be non-empty and validated before any state change; invalid names MUST be rejected naming the offending field.
- **FR-007**: Component data MUST be a non-null object; primitives, null and undefined MUST be rejected before attachment so a rejected attachment leaves the entity unchanged.
- **FR-008**: Reading or removing a component that is absent MUST both be rejected with the same stable UNKNOWN_COMPONENT error naming the entity identity and component name, and neither operation MAY mutate the entity.
- **FR-009**: The system MUST support queries that return a frozen array of live entity identities for every entity holding all of a set of required component names, with no identity returned for an entity that lacks a required name.
- **FR-010**: Query results MUST be frozen arrays of entity identities, MUST be deterministic in order for unchanged composition and MUST reflect composition changes only when a new query is performed.
- **FR-011**: A query with no matching entities MUST be a successful empty result, while a query with an invalid requirement MUST be rejected with a stable error.
- **FR-012**: Every rejected operation MUST report a stable code, a readable message and the entity identity, component name or field that caused the rejection.
- **FR-013**: Destroying an entity MUST release each of its components exactly once, remove it from the live listing, and make every later operation targeting it reject.
- **FR-014**: Destroying an entity MUST NOT affect any other entity or component in the manager.
- **FR-015**: Disposing a manager MUST release every entity and component exactly once, mark the manager disposed, and reject every later mutating operation.
- **FR-016**: A fresh manager created after disposal MUST start empty with no entities and MUST be able to create new identities.
- **FR-017**: When a component value exposes a `release()` or `dispose()` method, the manager MUST call it exactly once when that component is replaced, removed, or its entity is destroyed or its manager disposed; a release failure MUST be contained, MUST NOT prevent remaining releases, and MUST be observable in diagnostics.
- **FR-018**: Pausing, resuming or stopping the engine MUST NOT create, destroy or change entities or components; engine disposal MUST dispose an attached manager.
- **FR-019**: Diagnostics MUST expose entity count, live identities, component counts, the latest operation outcome and the latest release failure, without exposing mutable internal registries.
- **FR-020**: Reading diagnostics MUST be observational and MUST NOT trigger component callbacks, create entities, or change lifecycle state.
- **FR-021**: Entity and component behavior MUST remain independent of rendering, physics, input and asset subsystems, and MUST receive any engine timing from the engine rather than obtaining it directly.
- **FR-022**: All entity and component behavior MUST be verifiable with deterministic, injected inputs and without a browser, wall-clock time, a rendering surface or network access.
- **FR-023**: The subsystem MUST add no runtime dependencies and MUST NOT require a new installation step for validation.

### Key Entities *(include if feature involves data)*

- **Entity**: An identifiable game object that holds developer-defined components. It has a stable identity, belongs to one manager, and is live until destroyed or its manager is disposed.
- **Component**: A named, non-null object supplied by the developer and attached to an entity. At most one component of each name exists on an entity. A component may expose an optional release operation that is invoked exactly once when the component is replaced, removed, or its owner is destroyed.
- **Entity Manager**: The owner that creates and destroys entities, validates component operations, answers queries, and maps engine lifecycle changes to entity state.
- **Query**: A set of required component names used to select live entities whose composition satisfies every requirement, with deterministic result order.
- **Operation Record**: An observable record of the latest operation's kind, target, outcome and reason, retained for diagnostics without exposing mutable internals.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A developer can create 100 entities and destroy 50 of them with identities remaining unique and never reused in 100% of trials.
- **SC-002**: Across 1,000 component attachments and removals, each entity holds at most one component per name in 100% of sampled states.
- **SC-003**: In 1,000 sampled queries, every returned entity satisfies all requirements and no matching entity is omitted, in 100% of cases.
- **SC-004**: Repeated queries over unchanged composition return results in the same order in 100% of trials.
- **SC-005**: With 1,000 entities and 10,000 queries, mean query handoff stays below 0.167 ms (1 percent of a 16.67 ms frame budget), measured without a rendering surface.
- **SC-006**: 100% of invalid operations listed in the acceptance scenarios are rejected with a code, message and offending name or field.
- **SC-007**: After destroying an entity with five components, zero components remain attached to it and all other entities are unchanged in 100% of trials.
- **SC-008**: After manager disposal, zero components are released a second time across 100 subsequent operations.
- **SC-009**: Across 100 engine pause, resume and stop cycles, entity identities and component values are unchanged in 100% of cases.
- **SC-010**: Diagnostics report the correct live entity count and latest operation outcome in 100% of sampled states, including after disposal.

## Assumptions

- The engine lifecycle, game loop, input subsystem and scene management from preceding increments are available, and entity management attaches to the engine in the same managed way as scenes.
- Entities are independent of scenes in this increment; a scene remains an opaque container and does not own or enumerate entities.
- Component names are developer-chosen strings; the engine defines no component types, defaults or game semantics.
- Component data is opaque to the manager: the engine stores and returns developer-supplied values without interpreting them.
- Query results are read-only snapshots; long-lived references to query results are not expected to update automatically.
- Systems that iterate queries on every frame, transform hierarchies and physics behavior are outside this increment and can be added later.
- Validation uses the existing Docker Compose environment; no host runtime installation or network access is required.
