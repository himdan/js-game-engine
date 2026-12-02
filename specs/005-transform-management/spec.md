# Feature Specification: Transform Management

**Feature Branch**: `005-transform-management`

**Created**: 2026-11-30

**Status**: Approved

**Input**: User description: "Transform management — parent/child transforms with deterministic local and world position, rotation and scale; no rendering or physics behavior in core."

## Clarifications

### Session 2026-11-30

- Q: What convention should local transforms use for rotation units and operation order? → A: Radians; apply scale, then rotation, then translation.
- Q: When an entity gains or loses a parent, should its stored local values stay unchanged and its world placement be recomputed, or should its current world placement be preserved by adjusting local values? → A: Keep local values unchanged and recompute world placement from the new hierarchy.
- Q: What should an entity's world-transform read return to callers? → A: A frozen position, rotation and scale snapshot; no matrix is exposed in this increment.
- Q: How should transforms stay mathematically exact when a parent scale and child rotation are combined, given that no matrix is exposed? → A: Use one finite, non-zero uniform scalar scale so parent/child composition stays exact as position, rotation and scale.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Attach and Read Local Transforms (Priority: P1)

A game developer needs every entity to carry spatial state without that state being tied to a
renderer, scene or physics system. The transform layer gives an entity a local position,
rotation and scale that can be created, read and updated through a dedicated manager while
the developer remains free to define any other components.

**Why this priority**: Spatial state is the smallest useful slice; parents, systems and tools
all depend on a reliable local transform per entity.

**Independent Test**: Create two entities with a transform manager, read their initial local
values, update one entity's position, rotation and scale, and verify the other entity is
unchanged and the updated values are returned consistently.

**Acceptance Scenarios**:

1. **Given** an entity registered with a transform manager, **When** its transform is read,
   **Then** it returns a stable local position, rotation and scale with deterministic defaults.
2. **Given** a local transform, **When** its position, rotation or scale is replaced, **Then**
   subsequent reads return the new value and unrelated fields remain unchanged.
3. **Given** two entities, **When** one transform changes, **Then** the other transform is
   unchanged.
4. **Given** an entity without a registered transform, **When** a transform operation targets
   it, **Then** the operation is rejected with an actionable error and no state changes.

---

### User Story 2 - Build Parent/Child Hierarchies (Priority: P1)

A game developer needs to group entities so moving a parent changes the effective placement of
its children, while each child keeps its own local values. The transform layer maintains an
explicit parent link and rejects relationships that would make hierarchy resolution
ambiguous.

**Why this priority**: Hierarchies turn individual transforms into reusable object
assemblies, which is the core value of transform management.

**Independent Test**: Create a parent and child, set the child's parent, verify the parent link
and world transform, move the parent and verify the child's world transform changes while its
local values stay stable, then detach the child and verify it becomes a root.

**Acceptance Scenarios**:

1. **Given** two transform records, **When** one is set as the parent of the other, **Then**
   the child link is observable and the child's world transform reflects the parent.
2. **Given** a child with a parent, **When** the parent's local transform changes, **Then** the
   child's world transform changes on the next read without changing the child's local values.
3. **Given** a child with a parent, **When** the parent link is removed, **Then** the child
   becomes a root and its world transform equals its local transform.
4. **Given** a requested parent that is the entity itself or one of its descendants, **When**
   the link is set, **Then** it is rejected with a stable cycle error and the existing
   hierarchy is unchanged.
5. **Given** entities from different transform managers, **When** a parent link is requested,
   **Then** it is rejected without changing either manager.

---

### User Story 3 - Read Deterministic World Transforms (Priority: P1)

A game developer needs a single reproducible answer for an entity's effective placement after
the full parent chain is applied. Repeated reads with unchanged data must return equivalent
results in a stable order, and changes must be visible without frame-driven updates.

**Why this priority**: Correct world transforms are what downstream systems consume; hidden
timing or mutable results would make behavior hard to reproduce and test.

**Independent Test**: Build a three-level hierarchy, read the world transform twice, modify a
middle ancestor and verify the next read changes while the original returned snapshot remains
unchanged.

**Acceptance Scenarios**:

1. **Given** a root transform, **When** its world transform is read, **Then** it equals its
   local transform.
2. **Given** a nested transform chain, **When** any world transform is read, **Then** all
   ancestor transforms are applied in a deterministic order.
3. **Given** unchanged transforms, **When** the same world transform is read repeatedly,
   **Then** each result is equivalent and independent of earlier returned snapshots.
4. **Given** a snapshot returned earlier, **When** transforms later change, **Then** that
   snapshot does not change.
5. **Given** a change to any ancestor, **When** a descendant world transform is read, **Then**
   the result reflects the current hierarchy and values.

---

### User Story 4 - Reject Invalid Transform Operations (Priority: P2)

A game developer needs precise feedback when transform data or hierarchy operations are
invalid, so spatial mistakes are found at the point of misuse and never leave a partially
updated hierarchy.

**Why this priority**: A small, stable error vocabulary keeps hierarchy invariants intact and
makes failures easy to assert in tests.

**Independent Test**: Attempt non-finite values, zero scale, unknown entities, foreign
entities, self-parenting and descendant parenting; verify each rejection reports a stable
code, phase and field and leaves all transforms and parent links unchanged.

**Acceptance Scenarios**:

1. **Given** a request to set a non-finite position, rotation or scale component, **When** the
   update is attempted, **Then** it is rejected naming the offending field.
2. **Given** a request to set zero scale, **When** the update is attempted, **Then** it is
   rejected naming the offending scale field.
3. **Given** an unknown, destroyed or foreign entity, **When** a transform operation targets
   it, **Then** the operation is rejected with a stable reason and no hierarchy changes.
4. **Given** a rejected parent assignment, **When** diagnostics are inspected, **Then** the
   rejection code, phase and offending field are observable.
5. **Given** a rejected update, **When** transforms are read afterward, **Then** all values
   and parent links are exactly as they were before the attempt.

---

### User Story 5 - Keep Transform Lifecycle Explicit (Priority: P2)

A game developer needs entity destruction and manager disposal to clean up transform records
and parent links without mutating unrelated entities. Engine pause, resume and stop must not
change spatial data.

**Why this priority**: Stale parent links or transform records would corrupt world placement
long after a game object is gone, and pause/resume must remain behaviorally neutral.

**Independent Test**: Build a hierarchy, destroy a parent and verify children become roots with
unchanged local values; dispose the manager and verify all transform records are cleared;
attach the manager to an engine and verify pause/resume/stop cycles leave values unchanged.

**Acceptance Scenarios**:

1. **Given** a hierarchy, **When** a parent entity is destroyed, **Then** its direct children
   become roots and their local transforms remain unchanged.
2. **Given** a transform manager, **When** it is disposed, **Then** all transform records and
   parent links are cleared and later mutating operations reject.
3. **Given** a fresh manager after disposal, **When** it is created, **Then** it starts empty
   and accepts new transform records.
4. **Given** an engine with an attached transform manager, **When** the engine pauses,
   resumes or stops, **Then** every local value and parent link is unchanged.
5. **Given** an attached manager, **When** the engine is disposed, **Then** the transform
   manager is disposed once and diagnostics remain readable.

---

### User Story 6 - Observe Transform State Through Diagnostics (Priority: P3)

A game developer needs to inspect transform counts, root and child relationships, the latest
operation and the latest failure without changing spatial state.

**Why this priority**: Observability makes hierarchy and validation behavior assertable
without instrumenting game code.

**Independent Test**: Create transforms, assign parents, reject an invalid update, then inspect
diagnostics; verify frozen counts, stable identities, the latest operation and readability
after disposal.

**Acceptance Scenarios**:

1. **Given** a new transform manager, **When** diagnostics are inspected, **Then** zero
   transforms are reported.
2. **Given** several registered transforms, **When** diagnostics are inspected, **Then** the
   count and identities are observable in registration order.
3. **Given** a parent change, **When** diagnostics are inspected, **Then** the latest operation
   and target are observable.
4. **Given** a rejected operation, **When** diagnostics are inspected, **Then** the rejection
   code, phase and offending field are observable.
5. **Given** a disposed manager, **When** diagnostics are inspected, **Then** disposal is
   observable and no live transforms are reported.

---

### Edge Cases

- A parent chain must never contain a cycle, including self-parenting and indirect descendant
  parenting.
- Destroying a parent must detach its direct children without deleting them or changing their
  local values.
- Disposing a manager must clear every record and parent link while leaving diagnostics
  readable.
- A returned local or world snapshot must remain unchanged after later mutations.
- Non-finite numbers and zero scale must be rejected before any registration or parent change.
- Operations targeting an entity from another manager must be rejected without affecting
  either manager.
- An empty manager or an entity with no parent must resolve world transforms successfully.
- Engine pause, resume, stop and visibility changes must not recompute or mutate stored
  transforms.
- All behavior must be verifiable without a browser, wall-clock time, rendering surface or
  network access.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide a transform manager that registers spatial state for entities without defining game-specific component semantics.
- **FR-002**: Each registered entity MUST have exactly one local transform with position, rotation and scale fields.
- **FR-003**: Local transforms MUST have deterministic defaults for an entity that has just been registered.
- **FR-004**: The system MUST allow each local field to be read and replaced independently while leaving the other fields unchanged.
- **FR-005**: Local and world transform reads MUST return immutable snapshots that do not change when later transforms change.
- **FR-006**: Rotation values MUST be expressed in radians, and local composition MUST apply scale, then rotation, then translation.
- **FR-007**: Scale MUST be one finite, non-zero uniform scalar; position coordinates and rotation values MUST be finite.
- **FR-008**: Rejected updates MUST leave all local values and parent links unchanged.
- **FR-009**: The system MUST allow one entity to be set as the parent of another and MUST allow a parent link to be removed.
- **FR-010**: An entity MUST have at most one parent, while an entity MAY have any number of children in registration order.
- **FR-011**: Setting a parent to the entity itself or to one of its descendants MUST be rejected with a stable cycle error.
- **FR-012**: Parent links MUST be scoped to one transform manager; cross-manager links MUST be rejected.
- **FR-013**: World transforms MUST apply the complete ancestor chain deterministically and MUST NOT depend on frame timing.
- **FR-014**: Repeated world-transform reads over unchanged data MUST return equivalent results.
- **FR-015**: A change to any ancestor MUST be visible to descendants on the next world-transform read without mutating earlier snapshots.
- **FR-016**: The public world-transform result MUST be a frozen position, rotation and scale snapshot and MUST NOT expose a matrix in this increment.
- **FR-017**: When a parent link changes, the stored local transform MUST remain unchanged and the world transform MUST be recomputed from the new hierarchy.
- **FR-018**: Destroying a parent MUST detach its direct children to root status without changing their local transforms.
- **FR-019**: Disposing the transform manager MUST clear all records and parent links, reject later mutating operations and keep diagnostics readable.
- **FR-020**: A fresh transform manager created after disposal MUST start empty and accept new transform records.
- **FR-021**: Engine pause, resume, stop and visibility changes MUST NOT create, destroy or alter transform records or parent links.
- **FR-022**: Engine disposal MUST dispose an attached transform manager once.
- **FR-023**: Every rejected operation MUST report a stable code, readable message, operation phase and offending field.
- **FR-024**: Diagnostics MUST expose transform count, identities in registration order, parent relationships, the latest operation and the latest failure without exposing mutable internals.
- **FR-025**: Reading diagnostics MUST be observational and MUST NOT trigger hierarchy resolution side effects visible to callers.
- **FR-026**: Transform behavior MUST remain independent of rendering, physics, input, asset and scene subsystems.
- **FR-027**: All transform behavior MUST be verifiable with deterministic injected inputs and without a browser, wall-clock time, rendering surface or network access.
- **FR-028**: The subsystem MUST add no runtime dependencies and MUST NOT require a new installation step for validation.

### Key Entities *(include if feature involves data)*

- **Transform**: A registered entity's local spatial state and parent link, owned by exactly one transform manager.
- **Local Transform**: Immutable snapshot of position, rotation and scale values stored for an entity.
- **World Transform**: Immutable effective placement produced by applying the ancestor chain to a local transform.
- **Parent Link**: A directed relationship from one transform to another, with at most one parent per transform.
- **Transform Manager**: Owner that registers transforms, enforces hierarchy invariants, resolves world transforms, maps engine lifecycle and publishes diagnostics.
- **Operation Record**: Observable record of the latest attempted mutation or read with code, phase and field information.
- **Failure Record**: Observable record of the latest rejected operation retained for diagnostics.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of trials, each registered entity has exactly one transform and distinct local values remain isolated across at least 100 entities.
- **SC-002**: Across 1,000 local updates, 100% of unchanged fields and untouched entities remain deeply equal with identical field order and frozen nested `position` objects.
- **SC-003**: Across 1,000 parent/child reads, every world transform reflects all ancestors and no unrelated transform is omitted.
- **SC-004**: Repeated world-transform reads over unchanged data return equivalent snapshots in 100% of trials.
- **SC-005**: After any ancestor change, 100% of descendant world reads reflect the change while earlier snapshots remain unchanged.
- **SC-006**: 100% of invalid values, cycle attempts, unknown targets and foreign links are rejected with a code, message, phase and offending field.
- **SC-007**: After destroying a parent, 100% of direct children become roots with unchanged local values and no other entity changes.
- **SC-008**: After manager disposal, zero transform records or parent links remain readable as live and later mutating operations all reject.
- **SC-009**: Across 100 engine cycles of pause → resume → stop → start, all local values, parent links and world reads remain equivalent in 100% of cases.
- **SC-010**: With 1,000 entities, 1,000 hierarchy updates and 10,000 world reads, mean world-read handoff stays below 0.167 ms (1 percent of a 16.67 ms frame budget) without a rendering surface.
- **SC-011**: Diagnostics report correct counts, identities and latest outcomes in 100% of sampled states, including after disposal.

## Assumptions

- The entity system from feature 004 is available and supplies stable entity identities; the transform layer registers those identities rather than creating new entity types.
- Each transform manager owns its transform records; the same entity identity from another manager is treated as foreign.
- Scale is a single finite, non-zero number applied equally to both axes; negative values preserve reflection and do not collapse the transform.
- Transform operations remain available while the engine is paused because transforms are not frame-driven in this increment.
- Rendering, camera, interpolation, animation, collision and physics use of transforms is outside this increment.
- Snapshot-based world reads are sufficient; no live binding or automatically updating reference is provided.
- Validation uses the existing Docker Compose environment with no host Node.js installation and no new npm packages.
