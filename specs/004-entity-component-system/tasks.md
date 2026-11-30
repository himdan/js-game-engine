# Tasks: Entity and Component System

**Input**: Design documents from `/specs/004-entity-component-system/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Test tasks are included because FR-022 requires deterministic verification without a browser or wall-clock time, the success criteria require measurable verification, and `contracts/testability.md` defines the required fakes and scenarios. Tests are written first and must fail before implementation.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Single project**: `src/`, `tests/` at repository root
- Entity code lives in `src/entity/`; error code in `src/errors/EntityError.js`
- Tests live in `tests/unit/` and `tests/integration/`; fakes in `tests/fakes/`
- Browser demo lives in `examples/entity-demo/`

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create the module layout and verify the Docker-only environment without adding dependencies.

- [ ] T001 Create entity module directory and canonical state vocabularies in `src/entity/config.js`, covering `data-model.md` `Entity.state`, `EntityManager.state` and `ReleaseContext.reason`; include `EntityState` (`LIVE`, `DESTROYED`), `EntityManagerState` (`DETACHED`, `ACTIVE`, `SUSPENDED`, `DISPOSED`) and frozen release reasons (`replace`, `remove`, `destroy`, `dispose`) per R-001, R-010 and R-011
- [ ] T002 [P] Verify `compose.yaml`, `package.json` and `scripts/serve.js` run the existing test and demo commands from `quickstart.md` unchanged; record no new npm packages in `package.json`
- [ ] T003 [P] Verify `src/index.js` needs no Setup change and leave its imports untouched; public entity exports are added in T009 after the skeleton exists, per `contracts/entity-api.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Build the shared error, entity, diagnostics, fake and manager skeleton primitives that every user story needs.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T004 Implement `src/errors/EntityError.js` with the stable codes from `contracts/errors.md`, extending the `EngineError` shape in `src/errors/EngineError.js` and carrying `code`, `message`, `phase`, optional `field` and optional `details` per R-007; keep `RELEASE_FAILED` available for diagnostics without throwing it
- [ ] T005 [P] Implement the `Entity` skeleton in `src/entity/Entity.js`, honoring `data-model.md` `Entity.id`, `Entity.state`, `Entity._components` and `Entity.owner`; store an immutable identity and owner with an empty internal map, expose only `id`, `state`, `componentNames` and `getComponent(name)`, and reject mutation attempts per `contracts/entity-api.md`
- [ ] T006 [P] Implement the frozen snapshot builder skeleton in `src/entity/EntityDiagnostics.js`, honoring `data-model.md` `OperationRecord.sequence`, `OperationRecord.operation`, `OperationRecord.entityId`, `OperationRecord.componentName`, `OperationRecord.outcome`, `OperationRecord.code`, `OperationRecord.phase`, `OperationRecord.field`, `ReleaseFailureRecord.code`, `ReleaseFailureRecord.message`, `ReleaseFailureRecord.phase`, `ReleaseFailureRecord.entityId`, `ReleaseFailureRecord.componentName`, `ReleaseFailureRecord.notification`, `DiagnosticsSnapshot.state`, `DiagnosticsSnapshot.entityCount`, `DiagnosticsSnapshot.entityIds`, `DiagnosticsSnapshot.componentCount`, `DiagnosticsSnapshot.lastOperation` and `DiagnosticsSnapshot.lastReleaseFailure` per `contracts/diagnostics.md`
- [ ] T007 [P] Implement `tests/fakes/FakeComponent.js` and `tests/fakes/FakeEntityObserver.js` with the members and deterministic logging behavior defined in `contracts/testability.md`, including injected sequence numbers, one-shot release failures and diagnostics sampling without mutation
- [ ] T008 Create a minimal `src/entity/EntityManager.js` skeleton with constructor state `DETACHED`, an empty ordered registry and all internal fields from `data-model.md` `EntityManager.state`, `EntityManager._registry`, `EntityManager._destroyedIds`, `EntityManager._nextId`, `EntityManager._operationSequence`, `EntityManager._lastOperation`, `EntityManager._lastReleaseFailure`, `EntityManager._releasing` and `EntityManager._diagnosticsCache` per R-008, R-009 and R-011; do not implement creation, components or queries yet
- [ ] T009 Export `Entity`, `EntityManager`, `EntityState`, `EntityManagerState`, `EntityDiagnostics`, `EntityError` and `ENTITY_ERROR_CODES` from `src/index.js` per `contracts/entity-api.md`; keep all feature 001–003 tests passing

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Create and Identify Entities (Priority: P1) 🎯 MVP

**Goal**: A developer can create identifiable game objects without inheriting from an engine base class and refer to them reliably later.

**Independent Test**: Create several entities, record identities, list them, destroy one, create another and verify the destroyed identity is never reused, the unknown identity is rejected, and other entities are unchanged.

### Tests for User Story 1

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T010 [P] [US1] Write `tests/unit/entities.test.js` covering creation, unique stable identities, `entityIds` order, identity resolution by string and reference, `hasEntity`, unknown/destroyed/foreign targets and never-reuse after destruction, citing `data-model.md` `Entity.id`, `Entity.state`, `Entity.owner`, `EntityManager._registry`, `EntityManager._destroyedIds`, `EntityManager._nextId` and `DiagnosticsSnapshot.entityIds`, plus `contracts/errors.md`
- [ ] T011 [P] [US1] Write `tests/integration/entity-identity.test.js` verifying identity isolation between two managers, no shared counter state and stable behavior across manager lifecycle changes, citing `data-model.md` `Entity.owner`, `EntityManager._registry` and `EntityManager.state` per `contracts/entity-api.md`

### Implementation for User Story 1

- [ ] T012 [US1] Implement `manager.createEntity()` and `manager.entityIds` in `src/entity/EntityManager.js`, assigning manager-scoped identities from `data-model.md` `EntityManager._nextId`, inserting into `EntityManager._registry`, setting `Entity.id` and returning an entity whose `Entity.state` is `LIVE` per R-001; expose identities through frozen `DiagnosticsSnapshot.entityIds` order
- [ ] T013 [US1] Implement `getEntity(target)` and `hasEntity(target)` in `src/entity/EntityManager.js`, resolving identity strings through `data-model.md` `EntityManager._registry` and `EntityManager._destroyedIds` and entity references through `Entity.owner`, returning only entities whose `Entity.state` is `LIVE` per `contracts/entity-api.md`
- [ ] T014 [US1] Add target-resolution errors in `src/entity/EntityManager.js`, rejecting invalid targets, foreign owners, destroyed identities and unknown identities with `INVALID_ENTITY`, `FOREIGN_ENTITY`, `ENTITY_DESTROYED` and `UNKNOWN_ENTITY` from `contracts/errors.md`, leaving `data-model.md` `EntityManager._registry` and `EntityManager._destroyedIds` unchanged
- [ ] T015 [US1] Verify in `src/entity/EntityManager.js` that destruction records identities in `data-model.md` `EntityManager._destroyedIds` without decrementing `EntityManager._nextId` or reinserting into `EntityManager._registry`, satisfying SC-001 per R-011

**Checkpoint**: User Story 1 is fully functional and testable independently.

---

## Phase 4: User Story 2 - Compose Entities From Components (Priority: P1)

**Goal**: A developer can assemble game objects from named, developer-supplied parts with at most one value per name.

**Independent Test**: Create an entity, attach two components, read them back, replace one, remove the other and verify the entity's composition at each step while another entity stays unchanged.

### Tests for User Story 2

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T016 [P] [US2] Write `tests/unit/components.test.js` covering attachment, read-back, atomic replacement, removal, absent-component rejection, invalid names and invalid values, citing `data-model.md` `Entity._components`, `Component.name`, `Component.value` and `OperationRecord.componentName`, plus `contracts/errors.md`
- [ ] T017 [P] [US2] Write `tests/integration/entity-composition.test.js` using `tests/fakes/FakeComponent.js` to verify isolation between entities, attachment order in `entity.componentNames`, replaced value identity and one release callback per replacement or removal, citing `data-model.md` `Entity._components` and `Component.releaseContext` per `contracts/testability.md`

### Implementation for User Story 2

- [ ] T018 [US2] Implement `attachComponent(target, name, value)`, `getComponent(target, name)` and `removeComponent(target, name)` in `src/entity/EntityManager.js`, using `data-model.md` `Component.name` and `Component.value` to write, read and delete entries in `Entity._components` through a single map operation per mutation per R-004
- [ ] T019 [US2] Validate component names and values in `src/entity/EntityManager.js` before any target mutation, rejecting non-string, empty and whitespace-only `Component.name` with `INVALID_COMPONENT_NAME` and null, undefined, primitive or function `Component.value` with `INVALID_COMPONENT_DATA` per `contracts/errors.md` and R-003
- [ ] T020 [US2] Enforce atomic replacement and removal in `src/entity/EntityManager.js`, installing the new `Component.value` under `Component.name` before releasing the old one and deleting before release on removal, leaving `Entity._components` unchanged for every rejected operation per R-005
- [ ] T021 [US2] Complete `Entity.getComponent(name)` and `entity.componentNames` in `src/entity/Entity.js`, returning a frozen attachment-order snapshot of `Entity._components` names and rejecting absent `Component.name` reads with `UNKNOWN_COMPONENT` per `contracts/entity-api.md`

**Checkpoint**: User Stories 1 and 2 both work independently.

---

## Phase 5: User Story 3 - Query Entities By Composition (Priority: P1)

**Goal**: A developer can find every entity holding a required combination of components in reproducible order.

**Independent Test**: Create overlapping component sets, query for one and several required names, verify complete matches and stable order, change composition and verify only new queries reflect it.

### Tests for User Story 3

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T022 [P] [US3] Write `tests/unit/entity-queries.test.js` covering one-name and multi-name requirements, duplicate normalization, empty results, invalid requirements, frozen snapshots and stable order, citing `data-model.md` `QueryRequirement.requiredNames`, `Entity._components`, `EntityManager._registry` and `DiagnosticsSnapshot.entityIds`, plus `contracts/errors.md`
- [ ] T023 [P] [US3] Write `tests/integration/entity-query.test.js` verifying complete matches, no stale matches, repeated-query order and updates after attach/remove/destroy, citing `data-model.md` `Entity._components`, `EntityManager._registry` and `QueryRequirement.requiredNames` per SC-003 and SC-004

### Implementation for User Story 3

- [ ] T024 [US3] Implement `manager.query(requiredNames)` in `src/entity/EntityManager.js`, validating and normalizing `data-model.md` `QueryRequirement.requiredNames`, rejecting non-array, empty and invalid entries with `INVALID_QUERY`, and testing each live entity's `Entity._components` for every required `Component.name` per R-006
- [ ] T025 [US3] Return a frozen identity snapshot in creation order from `data-model.md` `EntityManager._registry`, with no entity objects, component values or mutable maps exposed, satisfying FR-010 and the `contracts/entity-api.md` query rules
- [ ] T026 [US3] Record a successful operation for an empty match and a rejected operation for invalid `data-model.md` `QueryRequirement.requiredNames` in `src/entity/EntityManager.js`, using the `INVALID_QUERY` code and `'requiredNames'` field from `contracts/errors.md` without changing `EntityManager._registry`

**Checkpoint**: User Stories 1–3 work independently.

---

## Phase 6: User Story 4 - Reject Invalid Operations With Actionable Errors (Priority: P2)

**Goal**: Invalid entity, component and query operations fail at the point of misuse with stable, actionable information and no state corruption.

**Independent Test**: Attempt invalid identities, names, values, queries, disposed-manager operations and foreign references; verify codes, phases, fields, unchanged composition and observable rejections.

### Tests for User Story 4

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T027 [P] [US4] Write `tests/unit/entity-errors.test.js` covering every code in `contracts/errors.md`, validation priority, phase and field rules and no state mutation for invalid targets, names, values, queries and lifecycle operations, citing `data-model.md` `OperationRecord.code`, `OperationRecord.phase`, `OperationRecord.field`, `OperationRecord.outcome`, `EntityManager._registry` and `Entity._components`
- [ ] T028 [P] [US4] Write `tests/integration/entity-failures.test.js` using `tests/fakes/FakeComponent.js` and `tests/fakes/FakeEntityObserver.js` to verify rejected operations are recorded, diagnostics counts are unchanged and foreign-manager references cannot affect either registry, citing `data-model.md` `Entity.owner`, `EntityManager._lastOperation` and `DiagnosticsSnapshot.lastOperation`

### Implementation for User Story 4

- [ ] T029 [US4] Complete validation priority in `src/entity/EntityManager.js` and `src/entity/Entity.js`, checking `MANAGER_DISPOSED`, `REENTRANT_RELEASE`, name or query shape, target resolution, value and absence in the order defined by `contracts/errors.md`, and throwing `EntityError` with the documented `phase` and `field`
- [ ] T030 [US4] Record every successful mutation, query and rejection in `src/entity/EntityManager.js`, incrementing `data-model.md` `EntityManager._operationSequence` and replacing `EntityManager._lastOperation` with all `OperationRecord` fields: `sequence`, `operation`, `entityId`, `componentName`, `outcome`, `code`, `phase` and `field` per R-009
- [ ] T031 [US4] Verify in `src/entity/EntityManager.js` that rejected operations leave `data-model.md` `EntityManager._registry`, `EntityManager._destroyedIds` and `Entity._components` unchanged, and that successful reads do not alter `EntityManager._operationSequence` or `EntityManager._lastOperation` per FR-012 and `contracts/diagnostics.md`
- [ ] T032 [US4] Enforce the release guard in `src/entity/EntityManager.js` using `data-model.md` `EntityManager._releasing`, rejecting create, attach, remove, destroy, query and dispose calls from release callbacks with `REENTRANT_RELEASE` while allowing reads and diagnostics, per R-008

**Checkpoint**: User Stories 1–4 work independently.

---

## Phase 7: User Story 5 - Keep Lifecycle and Disposal Explicit (Priority: P2)

**Goal**: Entity lifetime is explicitly controlled, engine lifecycle changes preserve entities, and disposal releases every component exactly once.

**Independent Test**: Create entities and components, pause/resume/stop the engine and verify no change; destroy one entity and verify siblings are untouched; dispose the engine and verify every remaining entity and component is released once and later operations reject.

### Tests for User Story 5

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T033 [P] [US5] Write `tests/unit/entity-lifecycle.test.js` covering manager transitions, unchanged entities while suspended, exact release counts for replace/remove/destroy/dispose, contained callback failures, reentrant callbacks and fresh-manager state, citing `data-model.md` `EntityManager.state`, `Entity.state`, `Entity._components`, `EntityManager._destroyedIds`, `EntityManager._lastReleaseFailure`, `Component.releaseContext` and `ReleaseFailureRecord.notification`
- [ ] T034 [P] [US5] Write `tests/integration/entity-engine.test.js` verifying `attachEntities()`, lifecycle mapping, 100 pause/resume/stop cycles with unchanged data, engine disposal mapping and no game loop handoff, citing `data-model.md` `EntityManager.state`, `Entity.state`, `EntityManager._registry` and `contracts/engine-integration.md`

### Implementation for User Story 5

- [ ] T035 [US5] Implement `attach()`, `suspend()` and `resume()` in `src/entity/EntityManager.js` and map them from `src/engine/Engine.js`, changing only `data-model.md` `EntityManager.state` and leaving `Entity.state`, `Entity._components` and `EntityManager._registry` untouched per R-010 and `contracts/lifecycle.md`
- [ ] T036 [US5] Implement release handling in `src/entity/EntityManager.js`, invoking `release(context)` or `dispose(context)` at most once after deleting a value from `Entity._components`, building frozen `Component.releaseContext` with `ReleaseContext.entityId`, `ReleaseContext.componentName` and `ReleaseContext.reason`, setting `EntityManager._releasing` around callbacks, and containing failures into all `ReleaseFailureRecord` fields plus `EntityManager._lastReleaseFailure` per R-005
- [ ] T037 [US5] Implement `destroyEntity(target)` and `manager.dispose()` in `src/entity/EntityManager.js`, removing from `EntityManager._registry`, marking `Entity.state` as `DESTROYED`, recording `EntityManager._destroyedIds`, releasing each `Entity._components` entry once and setting terminal `EntityManager.state` per `contracts/lifecycle.md` and R-011
- [ ] T038 [US5] Add `attachEntities(manager)` and the read-only `entities` getter to `src/engine/Engine.js`, attach during initialization, map pause/stop/resume/start and dispose, add no game loop handoff, and keep `engine.info` unchanged per `contracts/engine-integration.md`
- [ ] T039 [US5] Verify in `src/entity/EntityManager.js` that a fresh manager after disposal starts with empty `EntityManager._registry`, reset `EntityManager._nextId` and `DETACHED` `EntityManager.state`, satisfying FR-016 and SC-008

**Checkpoint**: User Stories 1–5 work independently.

---

## Phase 8: User Story 6 - Observe Entity State Through Diagnostics (Priority: P3)

**Goal**: A developer can inspect live counts, identities, the latest operation and the latest release failure without changing entity state.

**Independent Test**: Create and destroy entities, attach and remove components, induce a rejection and a callback failure, then inspect diagnostics at each point; verify frozen fields, no mutation on read and readability after disposal.

### Tests for User Story 6

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T040 [P] [US6] Write `tests/unit/diagnostics-entity.test.js` covering frozen nested snapshots, all `DiagnosticsSnapshot`, `OperationRecord` and `ReleaseFailureRecord` fields, no callback or state change on read and disposal observability, citing `data-model.md` `EntityManager._diagnosticsCache`, `EntityManager._lastOperation` and `EntityManager._lastReleaseFailure`
- [ ] T041 [P] [US6] Write `tests/integration/entity-diagnostics.test.js` verifying `manager.diagnostics` and `engine.entities.diagnostics`, correct counts and identities after mutations, latest rejection and failure, unchanged `engine.info` keys and post-disposal readability per `contracts/diagnostics.md`

### Implementation for User Story 6

- [ ] T042 [US6] Complete `src/entity/EntityDiagnostics.js` to build frozen snapshots from every `data-model.md` field: `DiagnosticsSnapshot.state`, `DiagnosticsSnapshot.entityCount`, `DiagnosticsSnapshot.entityIds`, `DiagnosticsSnapshot.componentCount`, `DiagnosticsSnapshot.lastOperation`, `DiagnosticsSnapshot.lastReleaseFailure`, `OperationRecord.sequence`, `OperationRecord.operation`, `OperationRecord.entityId`, `OperationRecord.componentName`, `OperationRecord.outcome`, `OperationRecord.code`, `OperationRecord.phase`, `OperationRecord.field`, `ReleaseFailureRecord.code`, `ReleaseFailureRecord.message`, `ReleaseFailureRecord.phase`, `ReleaseFailureRecord.entityId`, `ReleaseFailureRecord.componentName` and `ReleaseFailureRecord.notification` per `contracts/diagnostics.md`
- [ ] T043 [US6] Wire `manager.diagnostics` in `src/entity/EntityManager.js` to a cached snapshot built from `data-model.md` `EntityManager._diagnosticsCache`, `EntityManager._lastOperation`, `EntityManager._lastReleaseFailure`, `EntityManager._registry` and `Entity.state`, invalidating only on observable change and never invoking callbacks per FR-020
- [ ] T044 [US6] Ensure diagnostics in `src/entity/EntityDiagnostics.js` remain readable after disposal with `DISPOSED` state, zero counts, empty identities and retained latest records, and expose the same snapshot through `engine.entities.diagnostics` without adding `engine.info` fields per `contracts/diagnostics.md`

**Checkpoint**: All user stories are independently functional.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Demonstration, documentation, performance evidence and final validation.

- [ ] T045 [P] Create `examples/entity-demo/index.html` and `examples/entity-demo/main.js` using only the public API from `contracts/entity-api.md`, showing entity creation, component attach/replace/remove, identity queries, pause/resume and disposal with live diagnostics
- [ ] T046 [P] Document entity setup, composition, queries, release callbacks, errors, diagnostics and Docker validation commands in `README.md` using `quickstart.md` as the reference
- [ ] T047 Implement `tests/integration/entity-soak.test.js` with 1,000 entities, 10,000 queries, 1,000 component operations and 100 pause/resume cycles, verifying no duplicate identities, no stale query matches, exactly-once release, bounded records and mean query handoff below 0.167 ms (1 percent of the 16.67 ms frame budget) per `contracts/testability.md`
- [ ] T048 Audit `src/entity/`, `src/errors/EntityError.js` and `src/index.js` to confirm zero runtime dependencies and no imports from renderer, scene, input, physics, asset or component-specific modules, per FR-021, FR-023 and the constitution
- [ ] T049 Run full validation from `quickstart.md`: `docker compose run --rm engine-tests npm test`, the soak test, syntax checks and HTTP checks for `examples/entity-demo/` using the existing `scripts/serve.js`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories
- **User Stories (Phases 3–8)**: Implement in priority order; each story has its own independent test criteria, and later stories use the shared entity and component primitives from US1 and US2
- **Polish (Phase 9)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational — no dependencies on other stories
- **User Story 2 (P1)**: Can start after Foundational and US1 creation — composition tests arrange entities through the US1 API
- **User Story 3 (P1)**: Can start after Foundational and US1/US2 — query tests arrange components through the US2 API
- **User Story 4 (P2)**: Can start after Foundational and US1/US2/US3 — error tests exercise creation, composition and query paths
- **User Story 5 (P2)**: Can start after Foundational and US1/US2/US4 — lifecycle tests need components, rejections and release callbacks
- **User Story 6 (P3)**: Can start after Foundational and US1/US2/US4/US5 — diagnostics tests need operations and failures to observe
- Stories that edit `EntityManager.js`, `Engine.js` or `src/index.js` should be coordinated when worked in parallel

### Within Each User Story

- Tests are written first and must fail before implementation
- Foundational primitives precede story integration
- Core manager behavior precedes engine wiring
- Story checkpoint must pass before moving to the next priority

### Parallel Opportunities

- T002 and T003 can run in parallel during Setup
- T005, T006 and T007 can run in parallel during Foundational after T004; T008 and T009 wait for the primitives
- Test pairs within each story phase can run in parallel: T010/T011, T016/T017, T022/T023, T027/T028, T033/T034 and T040/T041
- T045, T046 and T047 can run in parallel during Polish
- Different stories can be assigned to different developers, with `EntityManager.js` treated as a shared coordination point

---

## Parallel Examples by User Story

```bash
# User Story 1
Task: "Write tests/unit/entities.test.js for identity and resolution"
Task: "Write tests/integration/entity-identity.test.js for manager isolation"

# User Story 2
Task: "Write tests/unit/components.test.js for attachment and replacement"
Task: "Write tests/integration/entity-composition.test.js for isolation and order"

# User Story 3
Task: "Write tests/unit/entity-queries.test.js for deterministic requirements"
Task: "Write tests/integration/entity-query.test.js for complete stable results"

# User Story 4
Task: "Write tests/unit/entity-errors.test.js for stable codes and fields"
Task: "Write tests/integration/entity-failures.test.js for rejection records"

# User Story 5
Task: "Write tests/unit/entity-lifecycle.test.js for release and disposal"
Task: "Write tests/integration/entity-engine.test.js for lifecycle mapping"

# User Story 6
Task: "Write tests/unit/diagnostics-entity.test.js for frozen snapshot fields"
Task: "Write tests/integration/entity-diagnostics.test.js for observable operations"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Run `tests/unit/entities.test.js` and `tests/integration/entity-identity.test.js` independently
5. Demo entity creation and identity resolution if ready

### Incremental Delivery

1. Setup + Foundational → shared primitives ready
2. Add User Story 1 → validate identities → MVP
3. Add User Story 2 → validate composition → demo
4. Add User Story 3 → validate deterministic queries → demo
5. Add User Story 4 → validate actionable errors → demo
6. Add User Story 5 → validate lifecycle and exact release → demo
7. Add User Story 6 → validate diagnostics → full feature
8. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Stories 1 and 2
   - Developer B: User Stories 3 and 6
   - Developer C: User Stories 4 and 5
   - Coordinate all edits to `src/entity/EntityManager.js` through one owner
3. Stories complete and integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps a task to a specific user story for traceability
- Each user story is independently completable and testable
- Verify tests fail before implementing
- Commit after each task or logical group
- Stop at any checkpoint to validate a story independently
- Field constraints are canonical in `data-model.md`; task citations point there rather than duplicating rules
