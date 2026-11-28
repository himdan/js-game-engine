# Tasks: Scene Management

**Input**: Design documents from `/specs/003-scene-management/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Test tasks are included because FR-020 requires deterministic verification without a browser or wall-clock time, the success criteria require measurable verification, and `contracts/testability.md` defines the required fakes and scenarios. Tests are written first and must fail before implementation.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Single project**: `src/`, `tests/` at repository root
- Scene code lives in `src/scene/`; error code in `src/errors/SceneError.js`
- Tests live in `tests/unit/` and `tests/integration/`; fakes in `tests/fakes/`
- Browser demo lives in `examples/scene-demo/`

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create the module layout and verify the Docker-only environment without adding dependencies.

- [X] T001 Create scene module directory and canonical state vocabularies in `src/scene/config.js`, covering `data-model.md` `Scene.state` and `SceneManager.state`; add no runtime dependencies
- [X] T002 [P] Verify `compose.yaml`, `package.json` and `scripts/serve.js` run the existing test and demo commands from `quickstart.md` unchanged; record no new npm packages in `package.json`
- [X] T003 [P] Verify `src/index.js` needs no Setup change and leave its imports untouched; public scene exports are added in T009 after the skeleton exists, per `contracts/scene-api.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Build the shared error, scene, diagnostics, fake and manager skeleton primitives that every user story needs.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T004 Implement `src/errors/SceneError.js` with the stable codes from `contracts/errors.md`, extending the `EngineError` shape in `src/errors/EngineError.js` and carrying `code`, `message`, `phase`, optional `field` and optional `details` per R-007
- [X] T005 [P] Implement the `Scene` skeleton in `src/scene/Scene.js`, honoring `data-model.md` `Scene.name`, `Scene.notifications`, `Scene.state`, `Scene.owner` and `Scene.disposeCalls`; validate names and store injected callbacks per `contracts/scene-api.md`
- [X] T006 [P] Implement the frozen snapshot builder skeleton in `src/scene/SceneDiagnostics.js`, honoring `data-model.md` `DiagnosticsSnapshot.state`, `DiagnosticsSnapshot.sceneNames`, `DiagnosticsSnapshot.activeScene`, `DiagnosticsSnapshot.lastTransition` and `DiagnosticsSnapshot.lastNotificationFailure` per `contracts/diagnostics.md`
- [X] T007 [P] Implement `tests/fakes/FakeScene.js` with the members and deterministic logging behavior defined in `contracts/testability.md`, including shared sequence logs, injected failures, extra hooks and a `disposeCalls` counter
- [X] T008 Create a minimal `src/scene/SceneManager.js` skeleton with constructor state `DETACHED`, an empty ordered registry and internal active identity, honoring `data-model.md` `SceneManager.state`, `SceneManager._registry` and `SceneManager._activeScene` per R-001; do not implement activation or frame handoff yet
- [X] T009 Export `Scene`, `SceneManager`, `SceneState`, `ManagerState`, `SceneDiagnostics`, `SceneError` and `SCENE_ERROR_CODES` from `src/index.js` per `contracts/scene-api.md`; keep all feature 001 and 002 tests passing

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Register and Activate Scenes (Priority: P1) 🎯 MVP

**Goal**: A developer can define distinct named parts of a game and make exactly one of them current through a single, observable switch.

**Independent Test**: Register several named scenes, activate one, switch to another and activate the already active scene again. Verify exactly one active scene after each switch, `onExit` before `onEnter`, the outgoing scene suspended, no notifications for the no-op, and stable errors for duplicate, unknown and empty names.

### Tests for User Story 1

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T010 [P] [US1] Write `tests/unit/scenes.test.js` covering registration, unique non-empty names, name listing, first activation, switch order, outgoing suspension, no-op reactivation and duplicate/unknown/empty-name errors, citing `data-model.md` `Scene.name`, `Scene.state`, `SceneManager._registry`, `SceneManager._activeScene`, `TransitionRecord.sequence`, `TransitionRecord.from`, `TransitionRecord.to`, `TransitionRecord.order` and `TransitionRecord.outcome`, plus `contracts/errors.md`
- [X] T011 [P] [US1] Write `tests/integration/scene-transitions.test.js` using `tests/fakes/FakeScene.js` to verify exit-before-enter order, one active scene at every observed step and registration while active, verifying SC-001 and SC-002 per `contracts/testability.md`

### Implementation for User Story 1

- [X] T012 [US1] Complete registration and name listing in `src/scene/SceneManager.js`, citing `data-model.md` `Scene.name`, `Scene.owner` and `SceneManager._registry`; reject duplicate, disposed and invalid names with codes from `contracts/errors.md` and never change the active scene
- [X] T013 [US1] Implement `activate(name, timing)` in `src/scene/SceneManager.js` with exit-before-enter order, outgoing suspension, incoming activation, same-active no-op and transition recording, citing `data-model.md` `Scene.state`, `SceneManager._activeScene`, `SceneManager._notifying`, `SceneManager._lastTiming`, `TransitionRecord.sequence`, `TransitionRecord.from`, `TransitionRecord.to`, `TransitionRecord.order`, `TransitionRecord.outcome` and `TransitionRecord.restored` per R-003
- [X] T014 [US1] Add registration and activation error reporting in `src/scene/SceneManager.js`, using `INVALID_SCENE_NAME`, `DUPLICATE_SCENE_NAME`, `UNKNOWN_SCENE` and `SCENE_DISPOSED` with `field` set to the offending name per `contracts/errors.md`
- [X] T015 [US1] Verify in `src/scene/SceneManager.js` that registering while active and reactivating the already active scene leave `SceneManager._activeScene`, `Scene.state` and `TransitionRecord.sequence` unchanged per the spec Edge Cases section

**Checkpoint**: User Story 1 is fully functional and testable independently.

---

## Phase 4: User Story 2 - Drive One Scene Per Frame (Priority: P1)

**Goal**: The active scene receives exactly one update followed by one render notification per engine frame, and inactive scenes receive nothing.

**Independent Test**: Activate one of two scenes, run several frames, switch to the other scene and run more frames. Verify update-before-render order, timing identity, no duplicate notification for one frame number, no notification for the inactive scene and no notification when no scene is active.

### Tests for User Story 2

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T016 [P] [US2] Write `tests/unit/frame-handoff.test.js` covering update-before-render order, timing identity, duplicate `frameNumber` no-op and empty-manager behavior, citing `data-model.md` `TimingRecord.frameNumber`, `TimingRecord.deltaTime`, `TimingRecord.timestamp`, `TimingRecord.elapsedRuntime`, `TimingRecord.fps`, `NotificationRecord.notification`, `NotificationRecord.scene` and `NotificationRecord.timing`
- [X] T017 [P] [US2] Write `tests/integration/scene-frame.test.js` using `tests/fakes/FakeScene.js` to verify only the active scene is notified across frames, a switch between frames affects the next frame and no active scene produces zero notifications, per FR-006, FR-007 and SC-004

### Implementation for User Story 2

- [X] T018 [US2] Implement `update(timing)` in `src/scene/SceneManager.js` with finite `timing.frameNumber` validation, per-frame deduplication, active-scene update and timing forwarding by identity, citing `data-model.md` `SceneManager._frameNumber`, `SceneManager._lastTiming`, `SceneManager._skipRenderFrame`, `TimingRecord.frameNumber`, `TimingRecord.deltaTime`, `TimingRecord.timestamp`, `TimingRecord.elapsedRuntime` and `TimingRecord.fps`; reject invalid timing with `INVALID_TIMING` per `contracts/errors.md`
- [X] T019 [US2] Implement `render()` in `src/scene/SceneManager.js` to deliver the same frame's timing to the active scene unless update failed for that frame, citing `data-model.md` `SceneManager._skipRenderFrame`, `NotificationRecord.notification`, `NotificationRecord.scene` and `NotificationRecord.timing` per `contracts/lifecycle.md`
- [X] T020 [US2] Add `setScenes(manager)` and optional scene handoffs in `src/engine/GameLoop.js`, placing update after the game update hook and render after `renderer.beginFrame()` but before the game render hook, keeping feature 001 behavior identical when no manager is attached per `contracts/engine-integration.md`

**Checkpoint**: User Stories 1 and 2 both work independently.

---

## Phase 5: User Story 3 - Follow Engine Lifecycle and Preserve Scene State (Priority: P2)

**Goal**: Scene activity follows engine pause, resume, stop and disposal while preserving which scene was current.

**Independent Test**: Activate a scene, run frames, pause and resume, stop, then dispose the engine. Verify no notifications while paused or stopped, the same scene after resume without a new entry notification, no entry replay, and all scenes disposed exactly once.

### Tests for User Story 3

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T021 [P] [US3] Write `tests/unit/scene-lifecycle.test.js` covering all `SceneManager.state` transitions, retained `SceneManager._activeScene` while suspended, no `onEnter` replay on resume, pause-time activation rejection and invalid lifecycle transitions, citing `data-model.md` `Scene.state` and `SceneManager.state` plus `contracts/lifecycle.md`
- [X] T022 [P] [US3] Write `tests/integration/scene-engine.test.js` verifying `attachScenes()` registration, lifecycle mapping, a failed engine `initialize()`, visibility hide/show, no-manager regression and unchanged `engine.info` keys per `contracts/engine-integration.md` and SC-005

### Implementation for User Story 3

- [X] T023 [US3] Implement `attach()`, `suspend()` and `resume()` in `src/scene/SceneManager.js` with idempotent attach, no scene notifications and retained active identity across suspension, citing `data-model.md` `SceneManager.state`, `SceneManager._activeScene` and `Scene.state` per R-004 and R-010
- [X] T024 [US3] Add `attachScenes(manager)` and the read-only `scenes` getter to `src/engine/Engine.js`, mapping initialize, start, pause, resume and stop to the manager without adding a configuration key, per `contracts/engine-integration.md`
- [X] T025 [US3] Ensure `src/engine/Engine.js` stops the loop before `manager.dispose()` and leaves scene diagnostics on `engine.scenes.diagnostics`, preserving the feature 001 `engine.info` shape per `contracts/diagnostics.md`

**Checkpoint**: User Stories 1–3 work independently.

---

## Phase 6: User Story 4 - Reject Invalid Operations With Actionable Errors (Priority: P2)

**Goal**: Invalid, paused-time, nested and failing scene operations are rejected or contained with stable, actionable information and no state corruption.

**Independent Test**: Attempt duplicate registration, unknown activation, paused activation, reentrant activation and disposed-manager operations; inject entry, exit, update and render failures. Verify stable codes, readable messages and offending names, atomic rollback, no nested transitions, contained frame failures and observable diagnostics.

### Tests for User Story 4

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T026 [P] [US4] Write `tests/unit/scene-errors.test.js` covering every code in `contracts/errors.md`, phase and field rules, error priority and no state mutation for duplicate, unknown, disposed, disposed-manager, invalid-lifecycle and invalid-timing operations, citing `data-model.md` `TransitionRecord.code`, `TransitionRecord.phase`, `TransitionRecord.field` and `TransitionRecord.outcome`
- [ ] T027 [P] [US4] Write `tests/integration/scene-failures.test.js` using `tests/fakes/FakeScene.js` to verify entry rollback, exit failure, reentrant notification rejection, contained update/render failures and diagnostic failure records, citing `data-model.md` `FailureRecord.code`, `FailureRecord.message`, `FailureRecord.phase`, `FailureRecord.field`, `FailureRecord.notification` and `FailureRecord.frameNumber`

### Implementation for User Story 4

- [ ] T028 [US4] Complete validation and error prioritization in `src/scene/SceneManager.js` and `src/scene/Scene.js`, implementing `SCENE_PAUSED`, `MANAGER_DISPOSED`, `INVALID_TRANSITION`, `REENTRANT_NOTIFICATION` and `INVALID_TIMING` with `field` and `details` rules from `contracts/errors.md`
- [ ] T029 [US4] Implement atomic rollback for `onExit` and `onEnter` failures in `src/scene/SceneManager.js`, restoring the previous active scene without a compensating re-entry notification and citing `data-model.md` `TransitionRecord.outcome`, `TransitionRecord.code`, `TransitionRecord.phase`, `TransitionRecord.field` and `TransitionRecord.restored` per R-003 and FR-014
- [ ] T030 [US4] Enforce the reentrancy guard in `src/scene/SceneManager.js` and `src/scene/Scene.js` around every notification, rejecting nested mutating operations without changing `SceneManager._notifying`, `SceneManager._activeScene` or `Scene.state`, per FR-013
- [ ] T031 [US4] Contain `onUpdate`, `onRender` and `onDispose` failures in `src/scene/SceneManager.js`, citing `data-model.md` `SceneManager._skipRenderFrame`, `FailureRecord.code`, `FailureRecord.message`, `FailureRecord.phase`, `FailureRecord.field`, `FailureRecord.notification` and `FailureRecord.frameNumber`; return normally and leave the active scene unchanged per FR-022

**Checkpoint**: User Stories 1–4 work independently.

---

## Phase 7: User Story 5 - Observe Scene State Through Diagnostics (Priority: P3)

**Goal**: A developer can inspect registered names, the active scene, the latest transition and the latest contained failure without changing scene state.

**Independent Test**: Register and switch scenes, induce a rejected transition and a contained frame failure, then inspect diagnostics. Verify complete frozen fields, no state change from reading, and that engine diagnostics remain unchanged.

### Tests for User Story 5

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T032 [P] [US5] Write `tests/unit/diagnostics-scene.test.js` covering frozen snapshots, nested freeze, no notification or state mutation on read and disposal observability, citing all `data-model.md` `DiagnosticsSnapshot` fields plus `TransitionRecord` and `FailureRecord` fields
- [ ] T033 [P] [US5] Write `tests/integration/scene-diagnostics.test.js` verifying names, active scene, success and rejection records, latest failure and unchanged `engine.info` keys per `contracts/diagnostics.md` and FR-015/FR-016

### Implementation for User Story 5

- [ ] T034 [US5] Complete `src/scene/SceneDiagnostics.js` to build frozen snapshots from `DiagnosticsSnapshot.state`, `DiagnosticsSnapshot.sceneNames`, `DiagnosticsSnapshot.activeScene`, `DiagnosticsSnapshot.lastTransition` and `DiagnosticsSnapshot.lastNotificationFailure`, citing every corresponding `data-model.md` field and `contracts/diagnostics.md`
- [ ] T035 [US5] Wire `manager.diagnostics` in `src/scene/SceneManager.js` to a cached frozen snapshot, citing `data-model.md` `SceneManager._diagnosticsCache`, `SceneManager._lastTransition` and `SceneManager._lastFailure`; invalidate only on observable change per FR-016
- [ ] T036 [US5] Ensure diagnostics in `src/scene/SceneDiagnostics.js` remain readable after manager disposal with `DISPOSED` state, empty scene names and no active scene, while retaining the latest transition and failure per `contracts/diagnostics.md`

**Checkpoint**: User Stories 1–5 work independently.

---

## Phase 8: User Story 6 - Dispose Scenes Explicitly and Reuse the Manager (Priority: P3)

**Goal**: Disposal is explicit, complete and isolated, and a new manager starts clean.

**Independent Test**: Dispose an inactive scene and verify the others remain usable; dispose the active scene and verify no later frame notifications; dispose the manager and verify every scene is disposed once, all later operations reject and a fresh manager starts empty.

### Tests for User Story 6

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T037 [P] [US6] Write `tests/unit/scene-disposal.test.js` covering inactive and active scene disposal, unaffected siblings, name tombstones, exactly-once `onDispose`, manager disposal and fresh-manager state, citing `data-model.md` `Scene.disposeCalls`, `Scene.state`, `Scene.owner`, `SceneManager._registry` and `SceneManager.state`
- [ ] T038 [P] [US6] Write `tests/integration/scene-disposal-engine.test.js` verifying engine disposal maps to manager disposal, no later frames, terminal manager operations and no retained scene notifications or callbacks per `contracts/lifecycle.md` and SC-007

### Implementation for User Story 6

- [ ] T039 [US6] Complete `Scene.dispose()` in `src/scene/Scene.js` with the terminal guard, one `onDispose` invocation, contained disposal failure and owner reconciliation when the disposed scene was active, citing `data-model.md` `Scene.state`, `Scene.owner` and `Scene.disposeCalls`
- [ ] T040 [US6] Implement `disposeScene(name)` and `dispose()` in `src/scene/SceneManager.js` with disposed tombstones, active identity clearing, exactly-once disposal, registry clearing and terminal state, citing `data-model.md` `SceneManager._registry`, `SceneManager._activeScene`, `SceneManager.state`, `Scene.state` and `Scene.disposeCalls` per R-012
- [ ] T041 [US6] Verify in `src/scene/SceneManager.js` that a fresh manager constructor yields an empty registry and no active scene after a previous manager was disposed, satisfying SC-010 per `contracts/scene-api.md`

**Checkpoint**: All user stories are independently functional.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Demonstration, documentation, performance evidence and final validation.

- [ ] T042 [P] Create `examples/scene-demo/index.html` and `examples/scene-demo/main.js` using only the public API from `contracts/scene-api.md`, showing registration, activation, switching, pause/resume, disposal and live diagnostics
- [ ] T043 [P] Document scene setup, lifecycle, errors, diagnostics and Docker validation commands in `README.md` using `quickstart.md` as the reference
- [ ] T044 Implement `tests/integration/scene-soak.test.js` with 50 scenes, 1,000 switches, 10,000 frames and 100 pause/resume cycles, verifying exactly one active scene, exit-before-enter order, bounded records and mean handoff below 0.167 ms (1 percent of the 16.67 ms frame budget) per `contracts/testability.md`
- [ ] T045 Audit `src/scene/`, `src/errors/SceneError.js` and `src/index.js` to confirm zero runtime dependencies and no imports from renderer, entity, component, physics, asset or input modules, per FR-017, FR-018, FR-021 and the constitution
- [ ] T046 Run full validation from `quickstart.md`: `docker compose run --rm engine-tests npm test`, the soak test, syntax checks and HTTP checks for `examples/scene-demo/` using the existing `scripts/serve.js`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories
- **User Stories (Phases 3–8)**: Implement in priority order; each story has its own independent test criteria, and later stories use the shared activation primitive from US1
- **Polish (Phase 9)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational — no dependencies on other stories
- **User Story 2 (P1)**: Can start after Foundational and US1 activation — frame tests arrange an active scene through the US1 API, not through another story's code
- **User Story 3 (P2)**: Can start after Foundational and US1 activation — lifecycle tests arrange an active scene through the US1 API
- **User Story 4 (P2)**: Can start after Foundational and US1/US2 — error tests exercise activation and frame paths
- **User Story 5 (P3)**: Can start after Foundational and US1/US2/US4 — diagnostics tests need transitions and failures to observe
- **User Story 6 (P3)**: Can start after Foundational and US1 — disposal tests need registered and active scenes
- Stories that edit `SceneManager.js`, `Engine.js` or `GameLoop.js` should be coordinated when worked in parallel

### Within Each User Story

- Tests are written first and must fail before implementation
- Foundational primitives precede story integration
- Core manager behavior precedes engine wiring
- Story checkpoint must pass before moving to the next priority

### Parallel Opportunities

- T002 and T003 can run in parallel during Setup
- T005, T006 and T007 can run in parallel during Foundational after T004; T008 and T009 wait for the primitives
- Test pairs within each story phase can run in parallel: T010/T011, T016/T017, T021/T022, T026/T027, T032/T033 and T037/T038
- T042, T043 and T044 can run in parallel during Polish
- Different stories can be assigned to different developers, with `SceneManager.js` treated as a shared coordination point

---

## Parallel Examples by User Story

```bash
# User Story 1
Task: "Write tests/unit/scenes.test.js for registration and activation"
Task: "Write tests/integration/scene-transitions.test.js for exit-before-enter ordering"

# User Story 2
Task: "Write tests/unit/frame-handoff.test.js for update/render order"
Task: "Write tests/integration/scene-frame.test.js for active-only frame delivery"

# User Story 3
Task: "Write tests/unit/scene-lifecycle.test.js for manager and scene states"
Task: "Write tests/integration/scene-engine.test.js for engine lifecycle mapping"

# User Story 4
Task: "Write tests/unit/scene-errors.test.js for stable codes and fields"
Task: "Write tests/integration/scene-failures.test.js for rollback and containment"

# User Story 5
Task: "Write tests/unit/diagnostics-scene.test.js for frozen snapshot fields"
Task: "Write tests/integration/scene-diagnostics.test.js for observable transitions and failures"

# User Story 6
Task: "Write tests/unit/scene-disposal.test.js for scene-level disposal"
Task: "Write tests/integration/scene-disposal-engine.test.js for engine-level disposal"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Run `tests/unit/scenes.test.js` and `tests/integration/scene-transitions.test.js` independently
5. Demo named scene registration and switching if ready

### Incremental Delivery

1. Setup + Foundational → shared primitives ready
2. Add User Story 1 → validate registration and switching → MVP
3. Add User Story 2 → validate frame handoff → demo
4. Add User Story 3 → validate lifecycle preservation → demo
5. Add User Story 4 → validate errors, rollback and containment → demo
6. Add User Story 5 → validate diagnostics → demo
7. Add User Story 6 → validate disposal → full feature
8. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Stories 1 and 2
   - Developer B: User Stories 3 and 6
   - Developer C: User Stories 4 and 5
   - Coordinate all edits to `src/scene/SceneManager.js` through one owner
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
