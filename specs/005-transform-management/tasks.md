# Tasks: Transform Management

**Input**: Design documents from `/specs/005-transform-management/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Test tasks are included because FR-027 requires deterministic verification without a browser or wall-clock time, the success criteria require measurable verification, and `contracts/testability.md` defines the required fakes and scenarios. Tests are written first and must fail before implementation.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Single project**: `src/`, `tests/` at repository root
- Transform code lives in `src/transform/`; error code in `src/errors/TransformError.js`
- Tests live in `tests/unit/` and `tests/integration/`; fakes in `tests/fakes/`
- Browser demo lives in `examples/transform-demo/`

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create the module layout and verify the Docker-only environment without adding dependencies.

- [ ] T001 Create transform module directives and canonical state vocabularies in `src/transform/config.js`, covering `data-model.md` `LocalTransformSnapshot.position`, `LocalTransformSnapshot.rotation`, `LocalTransformSnapshot.scale`, `Transform.state`, `TransformManager.state`, `ParentLink.parentId` and `ParentLink.children`; include `TransformState` (`LIVE`, `DESTROYED`), `TransformManagerState` (`DETACHED`, `ACTIVE`, `SUSPENDED`, `DISPOSED`) and frozen defaults `{ x: 0, y: 0 }`, `0` and `1` per R-001, R-002 and R-008
- [ ] T002 [P] Verify `compose.yaml`, `package.json` and `scripts/serve.js` run the existing test and demo commands from `quickstart.md` unchanged; record no new npm packages in `package.json`
- [ ] T003 [P] Verify `src/index.js` needs no Setup change and leave its imports untouched; public transform exports are added in T010 after the skeleton exists, per `contracts/transform-api.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Build the shared error, transform, math, diagnostics, fake and manager skeleton primitives that every user story needs.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T004 Implement `src/errors/TransformError.js` with the stable codes from `contracts/errors.md`, extending the `EngineError` shape in `src/errors/EngineError.js` and carrying `code`, `message`, `phase`, optional `field` and optional `details` per R-007
- [ ] T005 [P] Implement the `Transform` skeleton in `src/transform/Transform.js`, honoring `data-model.md` `Transform.id`, `Transform.entityId`, `Transform.state`, `Transform._local`, `Transform._parentId`, `Transform._registrationOrder` and `Transform._owner`; store an immutable identity, alias and owner, expose only `id`, `entityId` and `state`, and reject public mutation per `contracts/transform-api.md`
- [ ] T006 [P] Implement pure validation and snapshot helpers in `src/transform/TransformMath.js`, honoring `data-model.md` `LocalTransformSnapshot.position`, `LocalTransformSnapshot.rotation`, `LocalTransformSnapshot.scale`, `WorldTransformSnapshot.position`, `WorldTransformSnapshot.rotation` and `WorldTransformSnapshot.scale`; validate finite values and non-zero uniform scale and build deeply frozen snapshots per R-001, R-002 and R-003
- [ ] T007 [P] Implement the frozen snapshot builder skeleton in `src/transform/TransformDiagnostics.js`, honoring `data-model.md` `DiagnosticsSnapshot.state`, `DiagnosticsSnapshot.transformCount`, `DiagnosticsSnapshot.transformIds`, `DiagnosticsSnapshot.rootIds`, `DiagnosticsSnapshot.relationships`, `DiagnosticsSnapshot.lastOperation`, `DiagnosticsSnapshot.lastFailure`, `RelationshipEntry.entityId`, `RelationshipEntry.parentId`, `RelationshipEntry.children`, `OperationRecord.sequence`, `OperationRecord.operation`, `OperationRecord.entityId`, `OperationRecord.parentId`, `OperationRecord.outcome`, `OperationRecord.code`, `OperationRecord.phase`, `OperationRecord.field`, `FailureRecord.code`, `FailureRecord.message`, `FailureRecord.phase`, `FailureRecord.field`, `FailureRecord.entityId` and `FailureRecord.parentId` per `contracts/diagnostics.md`
- [ ] T008 [P] Implement `tests/fakes/FakeTransformObserver.js` and `tests/fakes/FakeEntitySink.js` with the members and deterministic logging behavior defined in `contracts/testability.md`, including injected sequence numbers, idempotent observer attachment, one-shot disposal notification and diagnostics sampling without mutation
- [ ] T009 Create a minimal `src/transform/TransformManager.js` skeleton with constructor state `DETACHED`, an empty ordered registry and all internal fields from `data-model.md` `TransformManager.state`, `TransformManager._registry`, `TransformManager._destroyedIds`, `TransformManager._nextRegistration`, `TransformManager._operationSequence`, `TransformManager._lastOperation`, `TransformManager._lastFailure`, `TransformManager._diagnosticsCache` and `TransformManager._entityObserver` per R-006, R-008 and R-011; do not implement registration, hierarchy or world reads yet
- [ ] T010 Export `Transform`, `TransformManager`, `TransformState`, `TransformManagerState`, `TransformDiagnostics`, `TransformError` and `TRANSFORM_ERROR_CODES` from `src/index.js` per `contracts/transform-api.md`; keep all feature 001–004 tests passing

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Attach and Read Local Transforms (Priority: P1) 🎯 MVP

**Goal**: A developer can register spatial state for an entity and read or update stable local values without any renderer, scene or physics dependency.

**Independent Test**: Register two entities, read their deterministic defaults, update one entity's position, rotation and scale independently, and verify the other entity and earlier snapshots remain unchanged.

### Tests for User Story 1

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T011 [P] [US1] Write `tests/unit/transforms.test.js` covering registration, identity aliases, default local values, independent field updates, frozen snapshots, `hasTransform`, duplicate registration, unknown/destroyed/foreign targets and isolation between transforms, citing `data-model.md` `Transform.id`, `Transform.entityId`, `Transform.state`, `Transform._local`, `Transform._owner`, `LocalTransformSnapshot.position`, `LocalTransformSnapshot.rotation`, `LocalTransformSnapshot.scale`, `TransformManager._registry` and `TransformManager._destroyedIds`, plus `contracts/errors.md`
- [ ] T012 [P] [US1] Write `tests/integration/transform-entity.test.js` using `tests/fakes/FakeEntitySink.js` to verify registration from entity identities and entity-like objects, manager isolation, and unchanged local values for untouched identities, citing `data-model.md` `Transform.entityId`, `Transform._owner`, `Transform._local` and `TransformManager._registry` per `contracts/transform-api.md`

### Implementation for User Story 1

- [ ] T013 [US1] Implement `manager.register(entity)` in `src/transform/TransformManager.js`, assigning `data-model.md` `Transform.id` and `Transform.entityId` from the entity identity, setting `Transform.state` to `LIVE`, storing `Transform._owner` and `Transform._registrationOrder`, inserting into `TransformManager._registry` in registration order, and rejecting duplicate live or destroyed identities with `DUPLICATE_TRANSFORM` before any mutation per R-006
- [ ] T014 [US1] Implement `manager.getLocal(target)`, `setPosition(target, x, y)`, `setRotation(target, radians)` and `setScale(target, value)` in `src/transform/TransformManager.js`, using `data-model.md` `LocalTransformSnapshot.position`, `LocalTransformSnapshot.rotation` and `LocalTransformSnapshot.scale` so each setter writes only its own field and leaves the others unchanged per R-003
- [ ] T015 [US1] Add target resolution and `manager.hasTransform(target)` in `src/transform/TransformManager.js`, rejecting invalid targets, foreign transform/entity references, destroyed identities and unknown identities with `INVALID_ENTITY`, `FOREIGN_TRANSFORM`, `TRANSFORM_DESTROYED` and `UNKNOWN_TRANSFORM` from `contracts/errors.md`, returning `true` only for a live transform owned by this manager, never throwing or recording from `hasTransform`, and leaving `data-model.md` `TransformManager._registry` unchanged

**Checkpoint**: User Story 1 is fully functional and testable independently.

---

## Phase 4: User Story 2 - Build Parent/Child Hierarchies (Priority: P1)

**Goal**: A developer can group transforms under one parent, inspect ordered children and prevent ambiguous cycles.

**Independent Test**: Set a parent, verify the parent link and ordered children, move the parent without changing child locals, clear the parent to make a root, and reject self- or descendant-parenting without changing the hierarchy.

### Tests for User Story 2

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T016 [P] [US2] Write `tests/unit/transform-hierarchy.test.js` covering parent assignment, replacement, detach, ordered children, local-value stability across reparenting, self/descendant cycle rejection, foreign parent rejection and rejection atomicity, citing `data-model.md` `Transform._parentId`, `Transform._registrationOrder`, `ParentLink.entityId`, `ParentLink.parentId`, `ParentLink.children`, `LocalTransformSnapshot.position`, `LocalTransformSnapshot.rotation` and `LocalTransformSnapshot.scale`, plus `contracts/hierarchy.md`
- [ ] T017 [P] [US2] Write `tests/integration/transform-hierarchy.test.js` verifying a three-level hierarchy, child ordering after reassignment, root status after detach and unchanged values after rejected parent operations, citing `data-model.md` `TransformManager._registry`, `Transform._parentId` and `ParentLink.children` per `contracts/transform-api.md`

### Implementation for User Story 2

- [ ] T018 [US2] Implement `manager.setParent(target, parentTarget)`, `clearParent(target)`, `getParent(target)` and `getChildren(target)` in `src/transform/TransformManager.js`, updating only `data-model.md` `ParentLink.entityId`, `ParentLink.parentId`, `ParentLink.children` and `Transform._parentId` while preserving `LocalTransformSnapshot.position`, `LocalTransformSnapshot.rotation` and `LocalTransformSnapshot.scale` per R-005
- [ ] T019 [US2] Enforce direct-child ordering in `src/transform/TransformManager.js` using `data-model.md` `Transform._registrationOrder` so `ParentLink.entityId`, `ParentLink.children`, `getChildren()` and relationship diagnostics never depend on the order in which parent links were assigned per `contracts/hierarchy.md`
- [ ] T020 [US2] Implement cycle detection in `src/transform/TransformManager.js` by walking upward from the proposed parent through `data-model.md` `Transform._parentId`, rejecting self-parenting and descendant parenting with `CYCLE_DETECTED` and field `parentId` before any write per R-004
- [ ] T021 [US2] Enforce manager-scoped parent links in `src/transform/TransformManager.js`, resolving parent targets through the same `TransformManager._registry` and rejecting foreign transforms and entities with `FOREIGN_TRANSFORM` without changing either manager per FR-012

**Checkpoint**: User Stories 1 and 2 both work independently.

---

## Phase 5: User Story 3 - Read Deterministic World Transforms (Priority: P1)

**Goal**: A developer can read one reproducible effective placement for any transform without frame timing or mutable references.

**Independent Test**: Build a three-level hierarchy, read the world snapshot twice, change a middle ancestor, verify the next read changes and the earlier snapshot stays frozen, and verify root world equals local with no matrix exposed.

### Tests for User Story 3

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T022 [P] [US3] Write `tests/unit/transform-math.test.js` covering rotation helpers, fixed scale → rotation → translation order, parent scale with child rotation, rotation sum, scale product, negative scales, root equality and frozen nested snapshots, citing `data-model.md` `LocalTransformSnapshot.position`, `LocalTransformSnapshot.rotation`, `LocalTransformSnapshot.scale`, `WorldTransformSnapshot.position`, `WorldTransformSnapshot.rotation` and `WorldTransformSnapshot.scale`, plus `contracts/math.md`
- [ ] T023 [P] [US3] Write `tests/integration/transform-world.test.js` verifying ancestor changes on the next read, repeated-read equivalence, independence from frames, and unchanged earlier snapshots across reparenting, citing `data-model.md` `Transform._parentId`, `Transform._local`, `WorldTransformSnapshot.position`, `WorldTransformSnapshot.rotation` and `WorldTransformSnapshot.scale` per SC-003, SC-004 and SC-005

### Implementation for User Story 3

- [ ] T024 [US3] Complete `TransformMath` in `src/transform/TransformMath.js` so root world snapshots equal local snapshots and nested world snapshots apply the contract formula from root to leaf using only finite `data-model.md` `LocalTransformSnapshot.position`, `LocalTransformSnapshot.rotation` and `LocalTransformSnapshot.scale` values per R-002
- [ ] T025 [US3] Implement `manager.getWorld(target)` in `src/transform/TransformManager.js` by resolving `data-model.md` `Transform._parentId` to the root and composing down to the target, then returning a new frozen `data-model.md` `WorldTransformSnapshot` with no matrix or live reference per FR-013 and FR-016
- [ ] T026 [US3] Verify in `src/transform/TransformManager.js` and `src/transform/TransformMath.js` that reads never rewrite `Transform._local`, `Transform._parentId` or `TransformManager._registry`, and that earlier world snapshots remain unchanged after later mutations per FR-005 and FR-015

**Checkpoint**: User Stories 1–3 work independently.

---

## Phase 6: User Story 4 - Reject Invalid Transform Operations (Priority: P2)

**Goal**: Invalid values and hierarchy operations fail at the point of misuse with stable, actionable information and no partial state change.

**Independent Test**: Submit non-finite values, zero scale, malformed targets, unknown and destroyed identities, foreign links and cycles; verify codes, phases, fields, diagnostics records and unchanged transforms.

### Tests for User Story 4

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T027 [P] [US4] Write `tests/unit/transform-errors.test.js` covering every `contracts/errors.md` code reachable before lifecycle implementation, validation priority, phase and field rules, and no state mutation for invalid values, targets, parents and reads, deferring `INVALID_TRANSITION` assertions to T032, citing `data-model.md` `OperationRecord.code`, `OperationRecord.phase`, `OperationRecord.field`, `OperationRecord.outcome`, `FailureRecord.code`, `FailureRecord.message`, `FailureRecord.phase`, `FailureRecord.field`, `TransformManager._registry` and `Transform._local`
- [ ] T028 [P] [US4] Write `tests/integration/transform-failures.test.js` using `tests/fakes/FakeTransformObserver.js` and `tests/fakes/FakeEntitySink.js` to verify rejected operations are recorded, local values and parent links are unchanged, and foreign-manager references cannot affect either registry, citing `data-model.md` `Transform._owner`, `TransformManager._lastOperation`, `TransformManager._lastFailure` and `DiagnosticsSnapshot.lastFailure`

### Implementation for User Story 4

- [ ] T029 [US4] Complete validation priority in `src/transform/TransformManager.js` and `src/transform/TransformMath.js`, checking `MANAGER_DISPOSED`, duplicate registration, field values, target shape, target resolution, parent resolution and cycles in the order defined by `contracts/errors.md`, and throwing `TransformError` with the documented `phase` and `field`
- [ ] T030 [US4] Record every successful mutation, world read, internal destroy notification, state-changing lifecycle transition and rejection in `src/transform/TransformManager.js`, incrementing `data-model.md` `TransformManager._operationSequence` and replacing `TransformManager._lastOperation` with all `OperationRecord` fields: `sequence`, `operation`, `entityId`, `parentId`, `outcome`, `code`, `phase` and `field` per R-008
- [ ] T031 [US4] Verify in `src/transform/TransformManager.js` that rejected operations leave `data-model.md` `TransformManager._registry`, `Transform._local`, `Transform._parentId` and `ParentLink.children` unchanged, and that successful local, parent, children and `hasTransform` reads do not alter `TransformManager._operationSequence` or `TransformManager._lastOperation` per FR-008 and `contracts/diagnostics.md`

**Checkpoint**: User Stories 1–4 work independently.

---

## Phase 7: User Story 5 - Keep Transform Lifecycle Explicit (Priority: P2)

**Goal**: Transform lifetime is explicitly controlled, engine lifecycle changes preserve spatial data, and entity destruction detaches children before disposal clears records.

**Independent Test**: Build a hierarchy, destroy a parent and verify direct children become roots with unchanged locals; dispose the manager and verify later operations reject; attach to an engine and verify 100 pause/resume/stop cycles leave values and links unchanged.

### Tests for User Story 5

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T032 [P] [US5] Write `tests/unit/transform-lifecycle.test.js` covering manager transitions and `INVALID_TRANSITION` assertions, unchanged transforms while suspended, entity destruction notifications, non-recursive direct-child detachment, unknown-identity ignore behavior, manager disposal, later-operation rejection and fresh-manager state, citing `data-model.md` `TransformManager.state`, `Transform.state`, `TransformManager._destroyedIds`, `TransformManager._registry`, `ParentLink.parentId`, `TransformManager._lastOperation` and `OperationRecord.operation`
- [ ] T033 [P] [US5] Write `tests/integration/transform-engine.test.js` verifying `attachTransforms()`, entity observer wiring in both attachment orders, 100 pause → resume → stop → start cycles plus hidden/visible visibility transitions with unchanged data, exact disposal ordering and no game loop handoff, citing `data-model.md` `TransformManager.state`, `Transform._local`, `Transform._parentId`, `TransformManager._entityObserver` and `contracts/engine-integration.md`

### Implementation for User Story 5

- [ ] T034 [US5] Implement `attach()`, `suspend()` and `resume()` in `src/transform/TransformManager.js` so only `data-model.md` `TransformManager.state`, `TransformManager._operationSequence` and `TransformManager._lastOperation` change through a successful `lifecycle` record, leaving `Transform.state`, `Transform._local`, `Transform._parentId` and `TransformManager._registry` untouched per R-009 and `contracts/engine-integration.md`
- [ ] T035 [US5] Implement `manager.dispose()` in `src/transform/TransformManager.js`, marking every `Transform.state` as `DESTROYED`, clearing `TransformManager._registry` and `TransformManager._entityObserver`, setting terminal `TransformManager.state`, recording one final `dispose` operation and leaving diagnostics readable per FR-019
- [ ] T036 [US5] Implement `manager.onEntityDestroyed(entityId)` and `manager.onEntityManagerDisposed()` in `src/transform/TransformManager.js`, marking the target `Transform.state` as `DESTROYED`, recording `TransformManager._destroyedIds`, detaching direct children by setting `ParentLink.parentId` to `null` without rewriting `Transform._local`, recording one successful `destroy` operation with the target identity in `TransformManager._lastOperation`, and unlinking `TransformManager._entityObserver` on entity-manager disposal per R-005
- [ ] T037 [US5] Add `attachTransformObserver(observer)` to `src/entity/EntityManager.js` and wire notifications from `destroyEntity()` and `dispose()` while preserving feature 004 behavior when no observer is attached, per `contracts/engine-integration.md`
- [ ] T038 [US5] Add `attachTransforms(manager)`, the read-only `transforms` getter, entity observer wiring through `attachTransformObserver()` in both attachment orders, lifecycle/disposal mapping and neutral hidden/visible visibility handling to `src/engine/Engine.js`, with no game loop handoff and no `engine.info` change per `contracts/engine-integration.md`

**Checkpoint**: User Stories 1–5 work independently.

---

## Phase 8: User Story 6 - Observe Transform State Through Diagnostics (Priority: P3)

**Goal**: A developer can inspect counts, identities, hierarchy relationships, the latest operation and the latest failure without changing transform state.

**Independent Test**: Register and parent transforms, induce a rejection, inspect diagnostics, and verify frozen fields, no mutation on read and readability after disposal.

### Tests for User Story 6

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T039 [P] [US6] Write `tests/unit/diagnostics-transform.test.js` covering frozen nested snapshots, all `DiagnosticsSnapshot`, `RelationshipEntry`, `OperationRecord` and `FailureRecord` fields, no state change on read and disposal observability, citing `data-model.md` `TransformManager._diagnosticsCache`, `TransformManager._lastOperation` and `TransformManager._lastFailure`
- [ ] T040 [P] [US6] Write `tests/integration/transform-diagnostics.test.js` verifying `manager.diagnostics` and `engine.transforms.diagnostics`, correct counts, identities, root IDs and relationship ordering after mutations, latest rejection, unchanged `engine.info` keys and post-disposal readability per `contracts/diagnostics.md`

### Implementation for User Story 6

- [ ] T041 [US6] Complete the snapshot builder from T007 in `src/transform/TransformDiagnostics.js` so every canonical `data-model.md` `DiagnosticsSnapshot`, `RelationshipEntry`, `OperationRecord` and `FailureRecord` field is built into a deeply frozen snapshot without changing its field definition, per `contracts/diagnostics.md`
- [ ] T042 [US6] Wire `manager.diagnostics` in `src/transform/TransformManager.js` to a cached snapshot built from `data-model.md` `TransformManager._diagnosticsCache`, `TransformManager._lastOperation`, `TransformManager._lastFailure`, `TransformManager._registry`, `Transform._parentId`, `ParentLink.entityId` and `ParentLink.children`, invalidating only on observable change per FR-024 and FR-025
- [ ] T043 [US6] Ensure diagnostics in `src/transform/TransformDiagnostics.js` remain readable after disposal with `DISPOSED` state, zero counts, empty identity and root arrays, empty relationships and retained latest records, and expose the same snapshot through `engine.transforms.diagnostics` without adding `engine.info` fields per `contracts/diagnostics.md`
- [ ] T044 [US6] Verify in `src/transform/TransformManager.js` that diagnostics reads never resolve world transforms, mutate `TransformManager._registry`, alter `Transform._local` or `Transform._parentId`, or append to `TransformManager._operationSequence` per FR-025

**Checkpoint**: All user stories are independently functional.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Demonstration, documentation, performance evidence and final validation.

- [ ] T045 [P] Create `examples/transform-demo/index.html` and `examples/transform-demo/main.js` using only the public API from `contracts/transform-api.md`, showing registration, parent/child chains, local updates, world snapshots, cycle rejection, entity destruction, pause/resume and disposal with live diagnostics
- [ ] T046 [P] Document transform setup, local values, hierarchy, world snapshots, errors, lifecycle, diagnostics and Docker validation commands in `README.md` using `quickstart.md` as the reference
- [ ] T047 [P] Implement `tests/integration/transform-soak.test.js` with 1,000 entities, 1,000 local or parent updates, 10,000 world reads and 100 pause → resume → stop → start cycles plus visibility transitions, verifying no stale parent links, frozen snapshots, exact diagnostics fields and mean world-read handoff below 0.167 ms (1 percent of the 16.67 ms frame budget), with the benchmark boundary immediately before and after the read loop using a test-only `node:perf_hooks` clock per `contracts/testability.md`
- [ ] T048 Audit `src/transform/`, `src/errors/TransformError.js`, `src/entity/EntityManager.js`, `src/engine/Engine.js` and `src/index.js` to confirm zero runtime dependencies and no transform imports from renderer, scene, input, physics, asset, clock, network or browser modules, per FR-026, FR-027, FR-028 and the constitution
- [ ] T049 Run full validation from `quickstart.md`: `docker compose run --rm engine-tests npm test`, the soak test, syntax checks across `src`, `tests` and `examples`, and HTTP checks for `examples/transform-demo/` using the existing `scripts/serve.js`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories
- **User Stories (Phases 3–8)**: Implement in priority order; each story has its own independent test criteria, and later stories use the shared transform primitives from US1 and US2
- **Polish (Phase 9)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational — no dependencies on other stories
- **User Story 2 (P1)**: Can start after Foundational and US1 registration — hierarchy tests arrange transforms through the US1 API
- **User Story 3 (P1)**: Can start after Foundational and US1/US2 — world tests arrange chains through hierarchy methods
- **User Story 4 (P2)**: Can start after Foundational and US1/US2/US3 — error tests exercise registration, hierarchy and read paths; lifecycle error assertions are deferred to US5
- **User Story 5 (P2)**: Can start after Foundational and US1/US2/US4 — lifecycle tests need parent links, rejections, observer fakes and lifecycle error paths
- **User Story 6 (P3)**: Can start after Foundational and US1/US2/US4/US5 — diagnostics tests need operations, rejections and disposal to observe
- Stories that edit `TransformManager.js`, `EntityManager.js`, `Engine.js` or `src/index.js` should be coordinated when worked in parallel

### Within Each User Story

- Tests are written first and must fail before implementation
- Foundational primitives precede story integration
- Core manager behavior precedes entity and engine wiring
- Story checkpoint must pass before moving to the next priority

### Parallel Opportunities

- T002 and T003 can run in parallel during Setup
- T005, T006, T007 and T008 can run in parallel during Foundational after T004; T009 and T010 wait for the primitives
- Test pairs within each story phase can run in parallel: T011/T012, T016/T017, T022/T023, T027/T028, T032/T033 and T039/T040
- T045, T046 and T047 can run in parallel during Polish
- Different stories can be assigned to different developers, with `TransformManager.js`, `EntityManager.js` and `Engine.js` treated as shared coordination points

---

## Parallel Example: User Story 1

```bash
# Launch all tests for User Story 1 together:
Task: "Write tests/unit/transforms.test.js"
Task: "Write tests/integration/transform-entity.test.js"

# Then implement after both tests fail:
Task: "Implement register in src/transform/TransformManager.js"
Task: "Implement local reads and setters in src/transform/TransformManager.js"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Test local transform registration and updates independently
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 → Test independently → Deploy/Demo
4. Add User Story 3 → Test independently → Deploy/Demo
5. Add User Stories 4–6 → Test independently → Deploy/Demo
6. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Stories 1 and 3
   - Developer B: User Stories 2 and 4
   - Developer C: User Stories 5 and 6
3. Stories complete and integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Verify tests fail before implementing
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same-file conflicts, cross-story dependencies that break independence
