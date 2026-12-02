# Research and Decision Log: Transform Management

All Technical Context unknowns are resolved below. Each entry records its context,
decision, rationale, alternatives considered and consequences, and serves as the
feature-level ADR log required by the constitution.

## R-001: Uniform scalar scale

**Context**: FR-006 and FR-007 require deterministic local values, while the selected
clarification forbids matrices and requires parent scale and child rotation to compose
exactly. Scale must also be safe for repeated parent/child composition.

**Decision**: Scale is one finite, non-zero numeric scalar applied equally to both axes;
negative values are allowed to preserve reflection. Defaults live in
`src/transform/config.js`, records in `src/transform/Transform.js`, and composition in
`src/transform/TransformMath.js`. Non-finite or zero scale is rejected with `INVALID_SCALE`
before any mutation.

**Rationale**: Uniform scale commutes with 2D rotation, so ancestor scale factors can be
multiplied and ancestor rotations added without shear or matrix decomposition. Negative
scale keeps reflection representable, while the non-zero rule prevents a degenerate
transform. One number is cheap to validate, snapshot and assert.

**Alternatives considered**: Vector or non-uniform scale was rejected because it does not
generally commute with rotation and would require matrix or shear decomposition that this
increment forbids. Zero scale was rejected because it collapses placement irreversibly.
Matrices were rejected because FR-016 forbids exposing them and they add decomposition
ambiguity.

**Consequences**: Public snapshots expose one `scale` number; no shear representation exists.
Reflection is encoded only by the sign of the scale.

## R-002: Radians and fixed local/world composition

**Context**: The 2026-11-30 clarification selected radians and local order
scale -> rotation -> translation. FR-006, FR-013 and FR-014 require deterministic
ancestor application and equivalent repeated reads.

**Decision**: Rotation is a finite number of radians and rotation offsets add along the
chain. Local transforms apply scale, then rotation, then translation. For a chain, world
values are resolved in `src/transform/TransformMath.js` with rotation as the sum of ancestor
rotations, scale as the product of ancestor scales, and position composed recursively as
`T(parentPos + rotate(parentRot)(parentScale * localPos))`. Here `parentPos`, `parentRot`
and `parentScale` are the parent's already-resolved world values; a root's world transform
equals its local transform.

**Rationale**: The fixed order and radians convention remove unit and operation-order
ambiguity. With the scalar scale from R-001, PRS composition stays exact as PRS, so world
reads need no matrix storage, inversion or decomposition. Recursive resolution from the root
gives one reproducible answer for any depth.

**Alternatives considered**: Degrees were rejected by the clarification. Rotation-before-scale
was rejected by the clarification. Matrix multiplication was rejected by FR-016. Unordered or
cached-from-frame traversal was rejected because it would break deterministic repeated reads.

**Consequences**: `src/transform/TransformMath.js` is the only composition authority. No
renderer, camera or physics code interprets these values in this increment.

## R-003: Frozen nested PRS snapshots

**Context**: FR-005, FR-016 and the clarification require local and world reads to return
immutable position, rotation and scale snapshots that never change when later transforms
change.

**Decision**: Reads return frozen nested PRS snapshots shaped as
`{ position: { x, y }, rotation, scale }`. The wrapper and nested position are frozen, and no
matrix, transform record, entity, parent, child or manager reference is included. Snapshots
are created by `src/transform/TransformMath.js` for both local and world reads; records
stay private to `src/transform/TransformManager.js` and `src/transform/Transform.js`.

**Rationale**: Deep freezing makes accidental caller mutation obvious and keeps earlier
snapshots stable, which is directly assertable in tests. Excluding live references preserves
manager authority over hierarchy invariants and satisfies the no-matrix contract.

**Alternatives considered**: Returning live records was rejected by FR-005. Exposing a matrix
was rejected by FR-016. Returning entity or parent links was rejected because callers could
bypass validation. Reusing one mutable result object was rejected because earlier snapshots
must remain unchanged.

**Consequences**: Downstream systems copy values into their own state. Snapshot allocation is
bounded by read count, not by retained history.

## R-004: One parent, ordered children, cycle rejection

**Context**: FR-009 through FR-012 require one optional parent per transform, any number of
children in registration order, manager-scoped links, and stable rejection of cycles.

**Decision**: `src/transform/TransformManager.js` stores at most one `parentId` and an ordered
list of child identities in registration order. Setting the entity itself or any descendant
as parent is rejected with `CYCLE_DETECTED` from `src/errors/TransformError.js` before any link
changes. Parent links are valid only inside the owning manager.

**Rationale**: A single parent makes world resolution a simple chain. Ordered children make
diagnostics deterministic without sorting. Checking the ancestor chain before mutation keeps
rejected parent assignments atomic.

**Alternatives considered**: Multiple parents were rejected because composition would become
ambiguous and order-dependent. Unordered child sets were rejected by the registration-order
requirement. Allowing cycles with later repair was rejected by FR-011. Cross-manager links
were rejected by FR-012.

**Consequences**: World resolution always terminates. Detach is an explicit link update, and
diagnostics can report parent relationships in a stable order.

## R-005: Parent changes are local-value neutral

**Context**: The 2026-11-30 clarification selected unchanged local values on parent change.
FR-017, FR-018 and SC-007 require world recomputation on read and direct-child detachment on
parent destruction.

**Decision**: Parent assignment and removal change only the link; stored position, rotation and
scale are untouched, and the next world read resolves from the new hierarchy. The
`onEntityDestroyed(entityId)` observer hook in `src/entity/EntityManager.js` tells
`src/transform/TransformManager.js` to detach direct children to root status with unchanged
local values. The `onEntityManagerDisposed()` hook only unlinks the observer; entity destruction notifications have already detached affected transforms, and engine disposal clears all remaining records and links.

**Rationale**: Local values remain the single authoring source, so no hidden world-to-local
conversion is needed. Detaching only direct children preserves each surviving child's own
link structure and matches explicit destruction semantics.

**Alternatives considered**: Preserving world placement by rewriting local values was rejected
by the clarification. Cascading child deletion was rejected by FR-018. Deferred cleanup on the
next frame was rejected by FR-021 and by the no-frame-updates decision in R-009.

**Consequences**: A child's world placement may jump when its parent changes; that is
intentional. Deeper descendants keep their immediate parent and resolve through the new root
chain on the next read.

## R-006: Dedicated manager with explicit engine and entity integration

**Context**: FR-001, FR-019 through FR-024 and the architecture constraints require one
authority for transform state, clean lifecycle mapping and cleanup when entities disappear.

**Decision**: `src/transform/TransformManager.js` is the sole owner of transform records,
keyed by stable entity identity within one manager scope. `Engine.attachTransforms(manager)`
in `src/engine/Engine.js` mirrors `attachEntities()`: one attachment while `CREATED`, a
read-only `engine.transforms` surface, and lifecycle mapping in initialize, start, resume,
pause, stop and dispose. `GameLoop` is unchanged. `src/entity/EntityManager.js` invokes the
observer hooks `onEntityDestroyed(entityId)` and `onEntityManagerDisposed()`. Public exports
are added in `src/index.js`.

**Rationale**: A dedicated manager keeps spatial state independent of scenes, rendering,
physics and input while still reacting to entity lifecycle. Mirroring the existing attachment
contract minimizes new concepts and avoids scheduler changes. Explicit hooks prevent stale
parent links without polling.

**Alternatives considered**: Scene-owned transforms were rejected by FR-026 and by coupling to
scene lifecycle. Physics-owned transforms were rejected by the constitution's separation of
physics and transformations. Storing transforms as generic entity components was rejected
because it duplicates ownership and bypasses hierarchy validation. Engine polling for
destroyed entities was rejected in favor of explicit hooks.

**Consequences**: A manager works standalone without an engine. An engine without an attached
manager behaves as in features 001 through 004. Cross-manager targets reject as
`FOREIGN_TRANSFORM` rather than silently sharing records.

## R-007: Stable TransformError vocabulary

**Context**: FR-023 requires a stable code, readable message, operation phase and offending
field for every rejection, with no partial state change.

**Decision**: `src/errors/TransformError.js` extends `EngineError` and freezes
`TRANSFORM_ERROR_CODES` with exactly these values: `INVALID_ENTITY`, `UNKNOWN_TRANSFORM`,
`DUPLICATE_TRANSFORM`, `FOREIGN_TRANSFORM`, `TRANSFORM_DESTROYED`, `INVALID_POSITION`,
`INVALID_ROTATION`, `INVALID_SCALE`, `CYCLE_DETECTED`, `MANAGER_DISPOSED` and
`INVALID_TRANSITION`. They cover bad targets, missing or duplicate records, foreign or
destroyed targets, invalid finite values and zero scale, cycles, disposal and invalid
lifecycle transitions. Validation always precedes mutation.

**Rationale**: A transform-specific error class keeps failures distinguishable from entity,
scene and input failures while preserving the established `EngineError` shape. Stable codes
and field names make rejection assertions precise and independent of message wording.

**Alternatives considered**: Reusing raw `EngineError` was rejected because callers could not
distinguish transform failures. Reusing `EntityError` was rejected for the same reason.
Message-based handling was rejected as brittle.

**Consequences**: Every documented rejection path has one code, phase and field rule. The
latest rejection is observable through diagnostics, and rejected operations leave all local
values and parent links unchanged.

## R-008: Bounded, cached diagnostics

**Context**: FR-024 and FR-025 require counts, registration-order identities, parent
relationships, the latest operation and the latest failure without exposing mutable internals
or triggering hierarchy side effects.

**Decision**: `src/transform/TransformDiagnostics.js` builds frozen snapshots containing
state, `transformCount`, `transformIds` in registration order, parent relationships,
`lastOperation` and `lastFailure`. The manager caches the snapshot and invalidates it only
after observable changes. Only the latest operation and latest failure are retained.
Diagnostics remain readable after disposal and report zero live transforms.

**Rationale**: A small frozen snapshot is cheap to read and safe to assert. Bounding retained
records prevents growth with frames or operations. Excluding transform records and snapshots
prevents diagnostics from becoming a mutable back door into spatial state.

**Alternatives considered**: A rolling event log was rejected because it grows without bound.
Exposing live maps was rejected by FR-024 and FR-025. Adding transform fields to `engine.info`
was rejected because feature 001 tests assert its exact keys.

**Consequences**: `engine.transforms.diagnostics` is the engine-level surface. Reading
diagnostics never resolves or mutates a hierarchy.

## R-009: No frame-driven updates

**Context**: FR-013, FR-021 and SC-009 require changes to be visible on the next read without
frame timing, and require pause, resume, stop and visibility changes to be neutral.

**Decision**: World transforms are computed on demand by `src/transform/TransformMath.js` when
read. There are no dirty flags, frame propagation passes or `GameLoop` hooks. Engine lifecycle
calls in `src/engine/Engine.js` only change manager state; they never create, destroy or alter
transform records or parent links.

**Rationale**: On-demand resolution removes timing from correctness, which makes repeated reads
and ancestor-change reads deterministic in tests. It also avoids scheduler coupling in an
increment where no transform system runs per frame.

**Alternatives considered**: Per-frame dirty propagation was rejected because it introduces
timing-dependent visibility and scheduler changes. Precomputed world caches were rejected
because they require invalidation discipline and can go stale. Physics-step-driven updates
were rejected by FR-026.

**Consequences**: World-read cost is proportional to ancestor depth rather than frame count.
Benchmarks measure direct reads without rendering or a frame loop.

## R-010: No runtime dependencies and Docker-only validation

**Context**: FR-027 and FR-028 require deterministic verification without a browser,
wall-clock time, rendering surface or network, with no new installation step.

**Decision**: The implementation uses native ES modules only. `src/index.js` exports the
transform API without adding packages; defaults remain in `src/transform/config.js` and math
remains in `src/transform/TransformMath.js`. Validation runs in the existing Docker Compose
environment with injected deterministic inputs and fakes.

**Rationale**: Native implementation preserves engine independence and keeps the subsystem
testable in isolation. Docker-only validation reuses the established environment and avoids
host toolchain drift or new dependency management.

**Alternatives considered**: A matrix or math npm package was rejected because R-001 and R-002
need no matrix and FR-028 forbids runtime dependencies. A host Node.js installation was
rejected because no new installation step is allowed. A browser-only harness was rejected
because validation must be deterministic and headless. Rendering or physics integration tests
as prerequisites were rejected by FR-026.

**Consequences**: Tests assert PRS math directly and exercise observer and lifecycle behavior
with fakes. The dependency and installation contracts of features 001 through 004 are
unchanged.
