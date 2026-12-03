# Tasks: Asset Loading

**Input**: Design documents from `/specs/007-asset-loading/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Test tasks are included because FR-033 requires deterministic verification without a browser, wall-clock time, network or rendering surface, the success criteria require measurable verification, and `contracts/testability.md` defines the required fakes and scenarios. Tests are written first and must fail before implementation.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Single project**: `src/`, `tests/` at repository root
- Asset code lives in `src/asset/`; error code in `src/errors/AssetError.js`
- Tests live in `tests/unit/` and `tests/integration/`; fakes in `tests/fakes/`
- Browser demo lives in `examples/asset-demo/`

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create the module layout and verify the Docker-only environment without adding dependencies.

- [X] T001 Create `src/asset/config.js` with canonical state vocabularies, covering `data-model.md` `Asset.state`, `AssetSnapshot.state` and `AssetDiagnosticsSnapshot.state`; include frozen `AssetState` (`PENDING`, `LOADING`, `LOADED`, `FAILED`) and `AssetManagerState` (`DETACHED`, `ACTIVE`, `SUSPENDED`, `DISPOSED`) per R-001, R-002 and R-003.
- [X] T002 [P] Verify `compose.yaml`, `package.json` and `scripts/serve.js` support the unchanged Docker-only test and demo commands from `quickstart.md`, with `"dependencies": {}` and no new installation step.
- [X] T003 [P] Verify `src/index.js` needs no Setup change and leave existing exports untouched; public asset exports are added in T010 per `contracts/engine-integration.md`.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Build the shared error, asset handle, validation, diagnostics, fake and manager skeleton primitives that every user story needs.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T004 Implement `src/errors/AssetError.js` with the stable codes from `contracts/errors.md`, extending the `EngineError` shape in `src/errors/EngineError.js` and carrying frozen `field` and `details` per R-004.
- [X] T005 [P] Implement the frozen `Asset` handle in `src/asset/Asset.js`, honoring `data-model.md` `Asset.id`, `Asset.name`, `Asset.source`, `Asset.state`, `Asset.result`, `Asset.failure`, `Asset.released`, `AssetHandle.id`, `AssetHandle.name` and `AssetHandle.owner`; expose only `id` and `name` while keeping owner and mutable record links hidden per `contracts/asset-api.md`.
- [X] T006 [P] Implement pure validation and snapshot helpers in `src/asset/AssetValidation.js`, honoring `data-model.md` `Asset.name`, `Asset.source`, `AssetSnapshot.id`, `AssetSnapshot.name`, `AssetSnapshot.source`, `AssetSnapshot.state`, `AssetSnapshot.result`, `AssetSnapshot.failure`, `FailureRecord.code`, `FailureRecord.message`, `FailureRecord.phase`, `FailureRecord.field` and `FailureRecord.assetId`; validate names, sources, targets and failures without touching manager state per R-007.
- [X] T007 [P] Implement the frozen diagnostics snapshot builder skeleton in `src/asset/AssetDiagnostics.js`, honoring `data-model.md` `AssetDiagnosticsSnapshot.state`, `AssetDiagnosticsSnapshot.assetCount`, `AssetDiagnosticsSnapshot.assetIds`, `AssetDiagnosticsSnapshot.lastOperation`, `AssetDiagnosticsSnapshot.lastFailure`, `AssetOperationRecord.sequence`, `AssetOperationRecord.operation`, `AssetOperationRecord.assetId`, `AssetOperationRecord.outcome`, `AssetOperationRecord.code`, `AssetOperationRecord.phase`, `AssetOperationRecord.field`, `FailureRecord.code`, `FailureRecord.message`, `FailureRecord.phase`, `FailureRecord.field` and `FailureRecord.assetId` per `contracts/diagnostics.md`.
- [X] T008 [P] Implement `tests/fakes/FakeAssetSource.js` and `tests/fakes/FakeAssetSink.js` with deterministic opaque source, result and failure inputs and recorded public deliveries defined in `contracts/testability.md`; do not import asset core or expose manager internals.
- [X] T009 Create a minimal `src/asset/AssetManager.js` skeleton with `DETACHED` state, an empty ordered registry, retired identities, counters and caches for operation and diagnostics records per R-003 and R-004; do not implement registration, loading, release, lifecycle or diagnostics yet.
- [X] T010 Export `Asset`, `AssetManager`, `AssetState`, `AssetManagerState`, `AssetDiagnostics`, `AssetError` and `ASSET_ERROR_CODES` from `src/index.js` per `contracts/engine-integration.md`; keep all feature 001–006 tests passing.

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Register and Inspect Asset Requests (Priority: P1) 🎯 MVP

**Goal**: A developer can declare reusable assets by logical name and opaque source, receive a stable identity and deterministic defaults, and inspect state without starting work.

**Independent Test**: Register two assets, read their default states, confirm identities appear in registration order, and verify reading one asset never changes the other.

### Tests for User Story 1

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T011 [P] [US1] Write `tests/unit/assets.test.js` covering registration, distinct manager-scoped integer identities in registration order, `PENDING`/`null`/`null` defaults, source opacity, frozen snapshots, duplicate names, unknown/foreign targets and manager isolation, citing `data-model.md` `Asset.id`, `Asset.name`, `Asset.source`, `Asset.state`, `Asset.result`, `Asset.failure`, `Asset.released`, `AssetHandle.id`, `AssetHandle.name`, `AssetHandle.owner`, `AssetSnapshot.id`, `AssetSnapshot.name`, `AssetSnapshot.source`, `AssetSnapshot.state`, `AssetSnapshot.result` and `AssetSnapshot.failure`, plus `contracts/asset-api.md`; confirm failure before T012.

### Implementation for User Story 1

- [X] T012 [US1] Implement `manager.register(name, source)` in `src/asset/AssetManager.js`, assigning `data-model.md` `Asset.id` from a monotonic manager-scoped counter and initializing `Asset.name`, `Asset.source`, `Asset.state`, `Asset.result`, `Asset.failure`, `Asset.released`, `AssetHandle.id`, `AssetHandle.name` and `AssetHandle.owner`; insert into registration order, reject duplicate active names before mutation, and return the opaque handle per R-003.
- [X] T013 [US1] Implement `assetIds`, `hasAsset(target)` and `getState(target)` in `src/asset/AssetManager.js`, resolving owned handles and integer identities through `data-model.md` `AssetHandle.id`, `AssetHandle.owner`, `Asset.id` and `Asset.released`, and returning new snapshots with `AssetSnapshot.id`, `AssetSnapshot.name`, `AssetSnapshot.source`, `AssetSnapshot.state`, `AssetSnapshot.result` and `AssetSnapshot.failure`; keep reads observational and preserve caller-owned source/result references per FR-015 and FR-032.

**Checkpoint**: User Story 1 is fully functional and testable independently.

---

## Phase 4: User Story 2 - Acquire Assets Without Blocking (Priority: P1)

**Goal**: A developer can request loading immediately, continue other work, and observe `LOADING`, `LOADED` or `FAILED` by reading state alone.

**Independent Test**: Register an asset, request loading, deliver a simulated completion, and verify that the request was observable as in-progress before settling and that earlier snapshots remain unchanged.

### Tests for User Story 2

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T014 [US2] Extend `tests/unit/assets.test.js` with non-blocking load sequences: `PENDING` → `LOADING` before completion, injected result reference on `LOADED`, failure record on `FAILED`, repeated request rejection, repeated-read equivalence and earlier-snapshot stability, citing `data-model.md` `Asset.state`, `Asset.result`, `Asset.failure`, `AssetSnapshot.state`, `AssetSnapshot.result` and `AssetSnapshot.failure`, plus FR-008–FR-011 and FR-035; confirm failure before T015.

### Implementation for User Story 2

- [X] T015 [US2] Implement `manager.requestLoad(target)` in `src/asset/AssetManager.js`, accepting only `data-model.md` `Asset.state` = `PENDING`, setting it to `LOADING` immediately, rejecting any earlier request or settled state with `ALREADY_LOADING`, and recording the operation per FR-008, FR-013 and R-002.
- [X] T016 [US2] Implement `manager.complete(target, result)` and `manager.fail(target, failure)` in `src/asset/AssetManager.js`, accepting only `LOADING`, storing the same caller-supplied result reference in `data-model.md` `Asset.result` / `AssetSnapshot.result`, or a frozen `FailureRecord` in `Asset.failure` / `AssetSnapshot.failure`, then settling `Asset.state`; ignore unknown, released or already settled targets and reject disposed managers per FR-010–FR-012 and R-006.

**Checkpoint**: User Stories 1–2 work independently.

---

## Phase 5: User Story 3 - Reject Invalid Asset Requests (Priority: P1)

**Goal**: Invalid names, sources, targets, failures and transitions fail at the point of misuse with stable diagnostics and no partial state change.

**Independent Test**: Submit empty identities, missing source references, duplicate names, invalid targets and invalid state transitions, and verify each rejection reports a stable code, message, phase and offending field while all asset values stay unchanged.

### Tests for User Story 3

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T017 [P] [US3] Write `tests/unit/asset-errors.test.js` covering every `contracts/errors.md` code, exact `phase`/`field`, frozen `details`, rejection atomicity and diagnostics recording, citing `data-model.md` `FailureRecord.code`, `FailureRecord.message`, `FailureRecord.phase`, `FailureRecord.field`, `FailureRecord.assetId`, `AssetOperationRecord.sequence`, `AssetOperationRecord.operation`, `AssetOperationRecord.assetId`, `AssetOperationRecord.outcome`, `AssetOperationRecord.code`, `AssetOperationRecord.phase`, `AssetOperationRecord.field`, `Asset.result`, `Asset.failure` and `Asset.released`; confirm failure before T019.
- [X] T018 [P] [US3] Write `tests/unit/asset-validation.test.js` covering blank names, missing/empty sources including empty strings, arrays, maps, sets and plain objects, malformed/foreign/released/disposal-destroyed targets, invalid failures and invalid transitions, citing `data-model.md` `Asset.name`, `Asset.source`, `Asset.state`, `AssetHandle.id`, `AssetHandle.name`, `AssetHandle.owner`, `FailureRecord.code`, `FailureRecord.message`, `FailureRecord.phase` and `FailureRecord.field`, plus `contracts/errors.md`; confirm failure before T019.

### Implementation for User Story 3

- [X] T019 [US3] Complete validation priority in `src/asset/AssetValidation.js` and `src/asset/AssetManager.js`, checking manager disposal, target shape/ownership, `data-model.md` `Asset.name`, `Asset.source`, duplicate active names, `Asset.state` transitions and failure shape in `contracts/errors.md` order before mutation per FR-026.
- [X] T020 [US3] Implement rejected-operation recording with `_reject(operation, error, context)` in `src/asset/AssetManager.js`, replacing `AssetOperationRecord.sequence`, `AssetOperationRecord.operation`, `AssetOperationRecord.assetId`, `AssetOperationRecord.outcome`, `AssetOperationRecord.code`, `AssetOperationRecord.phase` and `AssetOperationRecord.field`, and `FailureRecord.code`, `FailureRecord.message`, `FailureRecord.phase`, `FailureRecord.field` and `FailureRecord.assetId`, while leaving `data-model.md` `Asset.id`, `Asset.name`, `Asset.source`, `Asset.state`, `Asset.result`, `Asset.failure` and `Asset.released` unchanged per FR-027.
- [X] T021 [US3] Verify in `src/asset/AssetManager.js` that `assetIds`, `getState`, `hasAsset` and rejected operations never change `data-model.md` `Asset.released`, `Asset.result`, `Asset.failure` or `AssetOperationRecord.sequence` except for the rejection record itself, and that all asset records and identities remain equal to their pre-attempt state per FR-027 and FR-032.

**Checkpoint**: User Stories 1–3 work independently.

---

## Phase 6: User Story 4 - Release and Clean Up Assets Explicitly (Priority: P2)

**Goal**: A developer can release an asset or dispose the manager without stale completions reviving records.

**Independent Test**: Register and load an asset, release it, deliver a late completion, then dispose the manager and verify that records are cleared, diagnostics remain readable and a repeated disposal does nothing extra.

### Tests for User Story 4

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T022 [P] [US4] Write `tests/unit/asset-lifecycle.test.js` covering release from all four states, late completions after release, repeat release, disposal with mixed states, ignored/rejected late completions, repeated `dispose()` idempotency and fresh-manager state, citing `data-model.md` `Asset.id`, `Asset.state`, `Asset.result`, `Asset.failure`, `Asset.released`, `AssetSnapshot.id`, `AssetSnapshot.state`, `AssetSnapshot.result`, `AssetSnapshot.failure`, `AssetDiagnosticsSnapshot.state`, `AssetDiagnosticsSnapshot.assetCount` and `AssetDiagnosticsSnapshot.assetIds`; confirm failure before T023.

### Implementation for User Story 4

- [X] T023 [US4] Implement `manager.release(target)` in `src/asset/AssetManager.js`, removing the active record, retaining the retired `data-model.md` `Asset.id`, setting `Asset.released`, clearing `Asset.result` and `Asset.failure`, rejecting unknown/released/disposal-destroyed/foreign targets, and recording one release per FR-017, FR-018 and R-006.
- [X] T024 [US4] Verify in `src/asset/AssetManager.js` and `src/asset/AssetValidation.js` that late completion or failure for released, unknown or settled targets is ignored without recreating records or changing `data-model.md` `Asset.id`, `Asset.released`, `Asset.result`, `Asset.failure` or `AssetSnapshot.failure`, and that a disposed manager rejects with `MANAGER_DISPOSED` per FR-012 and FR-024.
- [X] T025 [US4] Implement `manager.dispose()` in `src/asset/AssetManager.js`, clearing the active registry and all `Asset.result` and `Asset.failure` values, marking tracked records released via `data-model.md` `Asset.released`, setting terminal `DISPOSED`, rejecting later mutations except repeated `dispose()`, recording one first disposal only and leaving diagnostics readable per FR-024, FR-025 and R-006.

**Checkpoint**: User Stories 1–4 work independently.

---

## Phase 7: User Story 5 - Integrate With Engine Lifecycle Without Coupling (Priority: P2)

**Goal**: An attached asset manager follows engine lifecycle transitions without changing asset data, remains usable while suspended, and is disposed once.

**Independent Test**: Attach a manager in either attachment order, cycle through initialize, start, pause, resume, stop and visibility changes, verify asset snapshots stay equivalent, then dispose the engine and verify the manager was disposed once.

### Tests for User Story 5

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T026 [P] [US5] Write `tests/integration/asset-engine.test.js` verifying `attachAssets()` in either attachment order, initialize/start/pause/resume/stop/hidden-visible mapping, 100 cycles with unchanged `data-model.md` `AssetSnapshot.id`, `AssetSnapshot.name`, `AssetSnapshot.source`, `AssetSnapshot.state`, `AssetSnapshot.result` and `AssetSnapshot.failure`, reads while suspended, engine disposal once and unchanged `engine.info`, citing `contracts/engine-integration.md`; confirm failure before T027.

### Implementation for User Story 5

- [X] T027 [US5] Implement `attach()`, `suspend()` and `resume()` in `src/asset/AssetManager.js` with idempotent transitions among `DETACHED`, `ACTIVE` and `SUSPENDED`, recording only state-changing `lifecycle` operations and leaving all `Asset` and `AssetSnapshot` fields unchanged per R-003 and `contracts/asset-api.md`.
- [X] T028 [US5] Add `attachAssets(manager)`, read-only `assets` getter, `AssetManagerState` import, lifecycle/visibility mapping and disposal order scenes → entities → transforms → cameras → assets → renderer → input in `src/engine/Engine.js`, with no game-loop hook and no `engine.info` change per FR-019–FR-023 and `contracts/engine-integration.md`.

**Checkpoint**: User Stories 1–5 work independently.

---

## Phase 8: User Story 6 - Observe Asset Diagnostics Without Mutation (Priority: P3)

**Goal**: A developer can inspect frozen diagnostics for manager state, ordered identities, latest operation and latest rejection without changing the data being inspected.

**Independent Test**: Register, request, settle, fail and release assets, inspect diagnostics at each step, and verify the visible fields are frozen, correct and unchanged by the inspection itself.

### Tests for User Story 6

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T029 [P] [US6] Write `tests/unit/diagnostics-asset.test.js` covering exact field order, deeply frozen nested records, `assetIds` registration order, no operation appended on reads, latest rejection retention and post-disposal readability, citing `data-model.md` `AssetDiagnosticsSnapshot.state`, `AssetDiagnosticsSnapshot.assetCount`, `AssetDiagnosticsSnapshot.assetIds`, `AssetDiagnosticsSnapshot.lastOperation`, `AssetDiagnosticsSnapshot.lastFailure`, `AssetOperationRecord.sequence`, `AssetOperationRecord.operation`, `AssetOperationRecord.assetId`, `AssetOperationRecord.outcome`, `AssetOperationRecord.code`, `AssetOperationRecord.phase`, `AssetOperationRecord.field`, `FailureRecord.code`, `FailureRecord.message`, `FailureRecord.phase`, `FailureRecord.field` and `FailureRecord.assetId`; confirm failure before T031.
- [X] T030 [P] [US6] Write `tests/integration/asset-diagnostics.test.js` verifying `manager.diagnostics` and `engine.assets.diagnostics`, correct counts/ordered identities/latest operation/failure after mixed activity, manager isolation, unchanged `engine.info` and post-disposal diagnostics, citing `data-model.md` `AssetDiagnosticsSnapshot.state`, `AssetDiagnosticsSnapshot.assetCount`, `AssetDiagnosticsSnapshot.assetIds`, `AssetDiagnosticsSnapshot.lastOperation` and `AssetDiagnosticsSnapshot.lastFailure`, plus `contracts/diagnostics.md`; confirm failure before T031.

### Implementation for User Story 6

- [X] T031 [US6] Complete `src/asset/AssetDiagnostics.js` builders to emit exact-order, deeply frozen snapshots from `data-model.md` `AssetDiagnosticsSnapshot.state`, `AssetDiagnosticsSnapshot.assetCount`, `AssetDiagnosticsSnapshot.assetIds`, `AssetDiagnosticsSnapshot.lastOperation`, `AssetDiagnosticsSnapshot.lastFailure`, `AssetOperationRecord.sequence`, `AssetOperationRecord.operation`, `AssetOperationRecord.assetId`, `AssetOperationRecord.outcome`, `AssetOperationRecord.code`, `AssetOperationRecord.phase`, `AssetOperationRecord.field`, `FailureRecord.code`, `FailureRecord.message`, `FailureRecord.phase`, `FailureRecord.field` and `FailureRecord.assetId`, with caller-supplied failure values normalized before freezing.
- [X] T032 [US6] Wire cached `manager.diagnostics` in `src/asset/AssetManager.js` to rebuild from `data-model.md` `AssetDiagnosticsSnapshot.state`, `AssetDiagnosticsSnapshot.assetCount`, `AssetDiagnosticsSnapshot.assetIds`, `AssetDiagnosticsSnapshot.lastOperation` and `AssetDiagnosticsSnapshot.lastFailure` only after observable change, keeping reads immutable and post-disposal readable per FR-028–FR-030.
- [X] T033 [US6] Cross-check implementation coverage in `src/asset/AssetManager.js`, `src/asset/AssetDiagnostics.js` and `src/engine/Engine.js` for every constrained field, explicitly citing `data-model.md` `Asset.id`, `data-model.md` `Asset.name`, `data-model.md` `Asset.source`, `data-model.md` `Asset.state`, `data-model.md` `Asset.result`, `data-model.md` `Asset.failure`, `data-model.md` `Asset.released`, `data-model.md` `AssetHandle.id`, `data-model.md` `AssetHandle.name`, `data-model.md` `AssetHandle.owner`, `data-model.md` `AssetSnapshot.id`, `data-model.md` `AssetSnapshot.name`, `data-model.md` `AssetSnapshot.source`, `data-model.md` `AssetSnapshot.state`, `data-model.md` `AssetSnapshot.result`, `data-model.md` `AssetSnapshot.failure`, `data-model.md` `FailureRecord.code`, `data-model.md` `FailureRecord.message`, `data-model.md` `FailureRecord.phase`, `data-model.md` `FailureRecord.field`, `data-model.md` `FailureRecord.assetId`, `data-model.md` `AssetOperationRecord.sequence`, `data-model.md` `AssetOperationRecord.operation`, `data-model.md` `AssetOperationRecord.assetId`, `data-model.md` `AssetOperationRecord.outcome`, `data-model.md` `AssetOperationRecord.code`, `data-model.md` `AssetOperationRecord.phase`, `data-model.md` `AssetOperationRecord.field`, `data-model.md` `AssetDiagnosticsSnapshot.state`, `data-model.md` `AssetDiagnosticsSnapshot.assetCount`, `data-model.md` `AssetDiagnosticsSnapshot.assetIds`, `data-model.md` `AssetDiagnosticsSnapshot.lastOperation` and `data-model.md` `AssetDiagnosticsSnapshot.lastFailure`; verify that `assetIds`, `getState`, `hasAsset` and diagnostics reads never change these values and that engine access matches manager diagnostics per FR-030–FR-032.

**Checkpoint**: All user stories are independently functional.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Demonstration, documentation, performance evidence and final validation.

- [X] T034 [P] Create `examples/asset-demo/index.html` and `examples/asset-demo/main.js` using only the public API from `contracts/asset-api.md`, showing registration, non-blocking load requests, injected success/failure, state-only completion observation, release, lifecycle and live diagnostics with no network or file loading.
- [X] T035 [P] Document asset setup, defaults, opaque references, lifecycle, errors, diagnostics and Docker validation commands in `README.md` using `quickstart.md` as reference.
- [X] T036 [P] Implement `tests/integration/asset-soak.test.js` with 1,000 assets, 1,000 load-state updates, 10,000 state/diagnostics reads and 100 pause → resume → stop → start cycles plus visibility transitions, verifying correct settles, ignored late completions, unchanged snapshots, exact diagnostics fields and mean read handoff below 0.167 ms with a test-only benchmark clock per `contracts/testability.md`.
- [X] T037 Audit `src/asset/`, `src/errors/AssetError.js`, `src/engine/Engine.js` and `src/index.js` to confirm zero runtime dependencies and no asset imports from renderer, scene, input, physics, audio, animation, UI, clock, network or browser modules, per FR-033, FR-034 and the constitution.
- [X] T038 Run full validation from `quickstart.md`: `docker compose run --rm engine-tests npm test`, focused suites, syntax checks across `src`, `tests` and `examples`, and HTTP check for `examples/asset-demo/` using the existing `scripts/serve.js`.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories
- **User Stories (Phases 3–8)**: Implement in priority order; each story has its own independent test criteria and reuses the shared asset primitives from earlier stories
- **Polish (Phase 9)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational — no dependencies on other stories
- **User Story 2 (P1)**: Can start after US1 registration and state reads; load sequences need registered assets
- **User Story 3 (P1)**: Can start after US2; rejection tests exercise registration, loading and settlement paths
- **User Story 4 (P2)**: Can start after US2 and US3; release tests need load/settle behavior and stable rejection codes
- **User Story 5 (P2)**: Can start after US1 and US3; engine lifecycle tests need registrations and rejection records while asset data is held steady
- **User Story 6 (P3)**: Can start after US3 and US4; diagnostics assertions need rejections, releases and disposal records
- Stories that edit `AssetManager.js`, `Engine.js` or `src/index.js` should be coordinated when worked in parallel

### Within Each User Story

- Tests are written first and must fail before implementation
- Pure validation and snapshot primitives precede manager integration
- Core manager behavior precedes engine wiring and diagnostics exposure
- Story checkpoint must pass before moving to the next priority

### Parallel Opportunities

- T002 and T003 can run in parallel during Setup
- T005, T006, T007 and T008 can run in parallel during Foundational after T004; T009 and T010 wait for the primitives
- T011 can be written while T002/T003 finish, but implementation waits for Foundational
- T017 and T018 can run in parallel during US3
- T022 and T026 can run in parallel after US3 because they use different test files
- T029 and T030 can run in parallel during US6
- T034, T035 and T036 can run in parallel during Polish
- Different stories can be assigned to different developers, with `AssetManager.js`, `Engine.js` and `src/index.js` treated as shared coordination points

---

## Parallel Example: User Story 1

```bash
# Launch all tests for User Story 1 first:
Task: "Write tests/unit/assets.test.js"

# After the test fails, implement in dependency order:
Task: "Implement manager.register in src/asset/AssetManager.js"
Task: "Implement assetIds, hasAsset and getState in src/asset/AssetManager.js"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Run `tests/unit/assets.test.js` independently
5. Demo registration and state inspection only; non-blocking loading arrives with US2

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Registration/inspection MVP
3. Add User Story 2 → Test independently → Basic asset loading available
4. Add User Story 3 → Test independently → Stable rejection vocabulary complete
5. Add User Story 4 → Test independently → Release and disposal complete
6. Add User Story 5 → Test independently → Engine lifecycle complete
7. Add User Story 6 → Test independently → Observability complete
8. Polish → Demo, documentation, soak evidence and full validation

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Stories 1 and 2
   - Developer B: User Stories 3 and 4
   - Developer C: User Stories 5 and 6
3. Coordinate all edits to `src/asset/AssetManager.js`, `src/engine/Engine.js` and `src/index.js`
4. Re-run the full suite after each story checkpoint

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Verify tests fail before implementing
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid vague tasks, same-file conflicts and cross-story dependencies that break independence
