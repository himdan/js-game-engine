---

description: "Task list for Engine Core and Lifecycle implementation"
---

# Tasks: Engine Core and Lifecycle

**Input**: Design documents from `/specs/001-engine-core-lifecycle/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included because the feature specification explicitly requires automated
unit and integration tests, lifecycle coverage, and a browser demonstration.

**Organization**: Tasks are grouped by user story to enable independent implementation
and testing of each story, in priority order from spec.md.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1 through US8)
- Include exact file paths in descriptions

## Path Conventions

- **Single project**: `src/`, `tests/`, `examples/` at repository root
- Internal modules are grouped by concern under `src/`
- Tests use in-repo fakes under `tests/fakes/`
- The browser demo is kept outside the runtime under `examples/minimal-demo/`

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [X] T001 Create source, test, fake, script and demo directories per plan.md (`src/`, `tests/unit/`, `tests/integration/`, `tests/fakes/`, `scripts/`, `examples/minimal-demo/`)
- [X] T002 Add `package.json` with `"type": "module"`, a `test` script for `node --test tests/unit tests/integration`, a `serve` script for `node scripts/serve.js`, and zero runtime dependencies; implement `scripts/serve.js` with only `node:http`, `node:fs` and `node:path` (spec.md → FR-013, SC-001; plan.md; R-016)
- [X] T003 [P] Add `Dockerfile`, `compose.yaml` and `.dockerignore` defining the Node.js 20+ container environment with `engine-tests` and `engine-demo` services per plan.md and R-017 (spec.md → FR-018, SC-011)
- [X] T004 [P] Add `.gitignore` for Node artifacts in `.gitignore` (plan.md; supports spec.md → FR-013)
- [X] T005 [P] Add repository README with Docker Compose setup, test and demo commands in `README.md` (spec.md → FR-001, FR-018, SC-001, SC-011)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T006 [P] Implement `EngineError` with codes INVALID_CONFIG, INITIALIZATION_FAILED, INVALID_TRANSITION, RUNTIME_FAILURE and DISPOSED in `src/errors/EngineError.js` (contracts/lifecycle.md)
- [X] T007 [P] Implement lifecycle state constants and transition guard for CREATED, INITIALIZED, RUNNING, PAUSED, STOPPED and DISPOSED in `src/engine/LifecycleState.js` (data-model.md → `Lifecycle State` values)
- [X] T008 [P] Implement configuration normalization, defaults and validation in `src/config/EngineConfig.js` and `src/config/defaults.js`, covering `Configuration.canvas`, `Configuration.width`, `Configuration.height`, `Configuration.backgroundColor`, `Configuration.targetFPS`, `Configuration.rendering`, `Configuration.debug`, `Configuration.autoStart` and `Configuration.backgroundBehavior` (data-model.md → `Configuration.*`)
- [X] T009 [P] Implement monotonic clock and delta cap in `src/time/Clock.js` and `src/time/TimeService.js`, producing `Frame Timing Record.timestamp`, `Frame Timing Record.deltaTime`, `Frame Timing Record.elapsedRuntime`, `Frame Timing Record.frameNumber` and `Frame Timing Record.fps`, with unit tests in `tests/unit/time.test.js` (data-model.md → `Frame Timing Record.*`)
- [X] T010 [P] Define renderer boundary in `src/renderer/Renderer.js` and implement the Canvas 2D adapter in `src/renderer/Canvas2DRenderer.js` with initialize, resize, beginFrame, endFrame and dispose (data-model.md → `Rendering Contract.*`)
- [X] T011 [P] Implement frozen runtime snapshot builder in `src/diagnostics/RuntimeDiagnostics.js` exposing `Runtime Diagnostics.state`, `Runtime Diagnostics.frameNumber`, `Runtime Diagnostics.deltaTime`, `Runtime Diagnostics.elapsedRuntime`, `Runtime Diagnostics.fps`, `Runtime Diagnostics.targetFPS`, `Runtime Diagnostics.canvasWidth` and `Runtime Diagnostics.canvasHeight` (data-model.md → `Runtime Diagnostics.*`)
- [X] T012 [P] Implement browser capability detection in `src/platform/BrowserEnvironment.js` and visibility listener management in `src/platform/VisibilityController.js`, honoring `Configuration.backgroundBehavior` (data-model.md → `Configuration.backgroundBehavior`)
- [X] T013 Implement single-loop scheduler and phase order in `src/engine/GameLoop.js`: timing, update, render unless paused or stopped, then schedule next frame, reusing the timing record in steady state to avoid unnecessary per-frame allocations (spec.md → FR-015; data-model.md → `Frame Timing Record.timestamp`; contracts/time-and-diagnostics.md)
- [X] T014 Implement `Engine` class skeleton with constructor, frozen `Engine Instance.config`, initial `Engine Instance.state`, and owned `Engine Instance.renderer`, `Engine Instance.loop`, `Engine Instance.time`, `Engine Instance.diagnostics` and `Engine Instance.visibility` references in `src/engine/Engine.js` (data-model.md → `Engine Instance.*`)
- [X] T015 [P] Create reusable `FakeClock`, `FakeFrameScheduler`, `FakeRenderingSurface` and `FakeDocument` in `tests/fakes/` for deterministic tests

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - Initialize Engine Runtime (Priority: P1) 🎯 MVP

**Goal**: Create a runtime bound to a valid canvas surface with applied configuration and no automatic loop start.

**Independent Test**: Initialize with a fake surface and valid config; assert state is INITIALIZED, renderer is initialized, no frame is scheduled, and invalid surface/config rejects with an actionable error.

### Tests for User Story 1

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T016 [P] [US1] Write initialization tests for valid surface, invalid surface, supported config and no-auto-start in `tests/integration/engine-init.test.js` (data-model.md → `Configuration.canvas`)

### Implementation for User Story 1

- [X] T017 [US1] Implement `Engine.initialize()` in `src/engine/Engine.js`: validate config, detect browser capabilities, call renderer initialize, transition CREATED → INITIALIZED, and start the loop only when `Configuration.autoStart` is true (data-model.md → `Configuration.canvas`, `Configuration.autoStart`; contracts/lifecycle.md)
- [X] T018 [US1] Export `Engine`, `EngineError` and lifecycle constants from `src/index.js`

**Checkpoint**: User Story 1 is fully functional and testable independently

---

## Phase 4: User Story 2 - Configure Runtime Behavior (Priority: P1)

**Goal**: Apply documented defaults, validate overrides, use documented fallbacks with diagnostics, and reject unsupported values with actionable errors.

**Independent Test**: Initialize with no config to verify defaults; with overrides to verify application; with invalid `targetFPS` and `debug` to verify fallback diagnostics; with invalid canvas, dimensions, backend, enum or unknown key to verify rejection.

### Tests for User Story 2

- [X] T019 [P] [US2] Write unit tests for defaults, overrides, fallbacks and rejections in `tests/unit/config.test.js`, citing `Configuration.targetFPS`, `Configuration.debug`, `Configuration.width`, `Configuration.height`, `Configuration.rendering`, `Configuration.backgroundBehavior` and unknown-key handling (data-model.md → `Configuration.*`)

### Implementation for User Story 2

- [X] T020 [US2] Add fallback diagnostic emission for `Configuration.targetFPS` and `Configuration.debug` in `src/config/EngineConfig.js` (data-model.md → `Configuration.targetFPS`, `Configuration.debug`)
- [X] T021 [US2] Add rejection of unsupported `Configuration.rendering`, invalid `Configuration.backgroundBehavior` and unknown top-level keys in `src/config/EngineConfig.js` (data-model.md → `Configuration.rendering`, `Configuration.backgroundBehavior`)
- [X] T022 [US2] Add JSDoc documenting all configuration defaults in `src/config/defaults.js` (data-model.md → `Configuration.*`)

**Checkpoint**: User Stories 1 and 2 both work independently

---

## Phase 5: User Story 3 - Start and Execute Cycles (Priority: P1)

**Goal**: Explicitly start the engine and execute deterministic update/render cycles using browser frame scheduling.

**Independent Test**: Start an initialized engine with a fake scheduler; assert one loop, timing initialized before first update, update before render, and rendering skipped while paused or stopped.

### Tests for User Story 3

- [X] T023 [P] [US3] Write integration tests for phase order, timing setup and duplicate-loop prevention in `tests/integration/engine-loop.test.js` (data-model.md → `Frame Timing Record.timestamp`, `Frame Timing Record.frameNumber`)
- [X] T027 [P] [US3] Write integration tests for runtime failure reporting when an update or render hook throws in `tests/integration/engine-loop.test.js` (contracts/lifecycle.md → `RUNTIME_FAILURE`; spec.md → FR-009)

### Implementation for User Story 3

- [X] T024 [US3] Implement `Engine.start()` in `src/engine/Engine.js`: transition INITIALIZED → RUNNING, reset timing and schedule exactly one frame (data-model.md → `Lifecycle State`; contracts/lifecycle.md)
- [X] T025 [US3] Implement loop tick orchestration in `src/engine/GameLoop.js` using calculate-timing, update, render, schedule order (data-model.md → `Frame Timing Record.timestamp`, `Frame Timing Record.deltaTime`)
- [X] T026 [US3] Add update and render hook registration with no game-specific behavior in `src/engine/Engine.js` (contracts/engine-api.md)
- [X] T028 [US3] Implement runtime failure wrapping in `src/engine/GameLoop.js` and `src/engine/Engine.js`: catch failures from update or render hooks, emit `EngineError` with `RUNTIME_FAILURE`, phase and details, cancel scheduling and stop further cycles (contracts/lifecycle.md → `RUNTIME_FAILURE`; spec.md → FR-009)

**Checkpoint**: MVP increment is complete; initialize, configure and execute cycles now work together

---

## Phase 6: User Story 4 - Pause and Resume (Priority: P2)

**Goal**: Pause and resume execution safely without losing game state or producing large delta times.

**Independent Test**: Start, pause, advance the fake clock by over 60 seconds, resume, and assert first delta is at most 0.25 seconds with no duplicate loops.

### Tests for User Story 4

- [X] T029 [P] [US4] Write integration tests for pause/resume, repeated calls and delta cap in `tests/integration/engine-loop.test.js` (data-model.md → `Frame Timing Record.deltaTime`)

### Implementation for User Story 4

- [X] T030 [US4] Implement `Engine.pause()` and `Engine.resume()` in `src/engine/Engine.js` with state transitions and timing reference reset (data-model.md → `Lifecycle State`, `Frame Timing Record.deltaTime`; contracts/lifecycle.md)
- [X] T031 [US4] Add idempotent repeated pause/resume handling in `src/engine/Engine.js`

**Checkpoint**: User Story 4 is independently testable

---

## Phase 7: User Story 5 - Stop Execution (Priority: P2)

**Goal**: Terminate execution cleanly with a terminal STOPPED state and rejected restarts.

**Independent Test**: Start then stop a runtime; assert pending frame cancelled, no further cycles, STOPPED state observed, and `start()` on the same instance rejects with INVALID_TRANSITION.

### Tests for User Story 5

- [X] T032 [P] [US5] Write lifecycle and loop tests for terminal stop behavior in `tests/unit/lifecycle.test.js` and `tests/integration/engine-loop.test.js` (data-model.md → `Lifecycle State`; contracts/lifecycle.md)

### Implementation for User Story 5

- [X] T033 [US5] Implement `Engine.stop()` in `src/engine/Engine.js` to cancel the pending frame and release `Engine Instance.loop` scheduling state (data-model.md → `Engine Instance.loop`)
- [X] T034 [US5] Enforce terminal STOPPED rule by rejecting `start()` from STOPPED in `src/engine/LifecycleState.js` (data-model.md → `Lifecycle State`)

**Checkpoint**: User Story 5 is independently testable

---

## Phase 8: User Story 6 - Observe Runtime Information (Priority: P2)

**Goal**: Expose read-only runtime diagnostics with bounded overhead.

**Independent Test**: Read `engine.info` during execution; assert all fields are present, writes do not mutate internal state, and overhead stays under 1 percent of frame time.

### Tests for User Story 6

- [X] T035 [P] [US6] Write unit tests for frozen snapshot, field coverage and write rejection in `tests/unit/diagnostics.test.js` (data-model.md → `Runtime Diagnostics.*`)

### Implementation for User Story 6

- [X] T036 [US6] Implement `Engine.info` getter in `src/engine/Engine.js` backed by `src/diagnostics/RuntimeDiagnostics.js`, exposing all `Runtime Diagnostics` fields (data-model.md → `Runtime Diagnostics.state`, `Runtime Diagnostics.frameNumber`, `Runtime Diagnostics.deltaTime`, `Runtime Diagnostics.elapsedRuntime`, `Runtime Diagnostics.fps`, `Runtime Diagnostics.targetFPS`, `Runtime Diagnostics.canvasWidth`, `Runtime Diagnostics.canvasHeight`)
- [X] T037 [US6] Enforce frozen snapshot semantics in `src/diagnostics/RuntimeDiagnostics.js` (data-model.md → `Runtime Diagnostics` read-only rule)

**Checkpoint**: User Story 6 is independently testable

---

## Phase 9: User Story 7 - Dispose Runtime Resources (Priority: P2)

**Goal**: Retire an engine instance without leaking callbacks, listeners or renderer resources.

**Independent Test**: Dispose from RUNNING, PAUSED and STOPPED states; assert zero active scheduled callbacks, zero visibility listeners, renderer disposed, and later operations rejected.

### Tests for User Story 7

- [X] T038 [P] [US7] Write integration tests for cleanup across states in `tests/integration/engine-loop.test.js` and `tests/integration/visibility.test.js` (data-model.md → `Engine Instance.renderer`, `Engine Instance.visibility`, `Engine Instance.loop`)

### Implementation for User Story 7

- [X] T039 [US7] Implement `Engine.dispose()` in `src/engine/Engine.js` to cancel scheduling, remove visibility listeners, dispose the renderer and transition to DISPOSED (data-model.md → `Lifecycle State`, `Engine Instance.*`; contracts/lifecycle.md)
- [X] T040 [US7] Reject all operations after disposal with EngineError in `src/engine/Engine.js` (contracts/lifecycle.md → `DISPOSED`)

**Checkpoint**: User Story 7 is independently testable

---

## Phase 10: User Story 8 - Handle Browser Lifecycle Events (Priority: P3)

**Goal**: Suspend and restore execution predictably when the browser tab becomes hidden or visible.

**Independent Test**: Toggle a fake document visibility state while running, manually paused, and with `backgroundBehavior` set to suspend or continue; assert configured policy is applied and manual pause is preserved.

### Tests for User Story 8

- [X] T041 [P] [US8] Write integration tests for visibility policy in `tests/integration/visibility.test.js` (data-model.md → `Configuration.backgroundBehavior`)

### Implementation for User Story 8

- [X] T042 [US8] Implement visibility event handling and auto-suspend flag in `src/platform/VisibilityController.js`, honoring suspend and continue policies (data-model.md → `Configuration.backgroundBehavior`)
- [X] T043 [US8] Wire auto-suspend and restore into `src/engine/Engine.js` so only auto-suspended instances resume on visibility restore (data-model.md → `Lifecycle State`)

**Checkpoint**: All eight user stories are independently functional

---

## Phase 11: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [X] T044 [P] Create minimal browser demonstration in `examples/minimal-demo/index.html` and `examples/minimal-demo/main.js` covering initialize, start, pause, resume, stop and dispose
- [X] T045 [P] Add public API usage documentation in `README.md` linking to `contracts/engine-api.md`
- [X] T046 Add 10,000-cycle soak test verifying delta cap, diagnostic overhead, pacing and steady-state allocation count in `tests/integration/soak.test.js` (spec.md → SC-009, FR-015; data-model.md → `Frame Timing Record.deltaTime`, `Runtime Diagnostics`)
- [X] T047 [P] Run static syntax checks with `node --check` across files in `src/` (spec.md → FR-014; plan.md)
- [X] T048 Execute the validation steps in `specs/001-engine-core-lifecycle/quickstart.md`, including the Docker Compose environment, browser demo and soak test (spec.md → SC-001 through SC-011; quickstart.md)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational phase completion
  - Story 1 and Story 2 are P1 and should be completed before P2/P3 work
  - Stories can proceed in parallel once foundation is complete and team capacity allows
- **Polish (Phase 11)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Starts after Foundational; no dependency on other stories
- **User Story 2 (P1)**: Starts after Foundational; integrates with US1 initialization but remains independently testable through config tests
- **User Story 3 (P1)**: Starts after Foundational and US1; provides the executable loop used by later stories
- **User Story 4 (P2)**: Depends on US3 loop behavior
- **User Story 5 (P2)**: Depends on US3 loop behavior
- **User Story 6 (P2)**: Depends on T011 diagnostics foundation and US3 frame updates
- **User Story 7 (P2)**: Depends on US3, US5 and US8 resource ownership
- **User Story 8 (P3)**: Depends on US3 and US4 lifecycle behavior

### Within Each User Story

- Tests MUST be written first and observed failing before implementation
- Foundational entities and contracts are consumed from Phase 2; story tasks add behavior only
- Story-specific implementation completes before its checkpoint
- No story task may modify another story's owned file without coordination

### Parallel Opportunities

- Setup tasks T003, T004 and T005 can run in parallel
- Foundational tasks T006 through T012 and T015 can run in parallel across different files
- Within each story, the marked test task can run in parallel with other independent test authoring
- Stories 1 and 2 can be developed in parallel after Foundation
- Stories 4, 5, 6 and 7 can be developed in parallel after Story 3
- Polish tasks T044, T045 and T047 can run in parallel

---

## Parallel Example: User Story 1

```bash
# Launch independent setup tasks together:
Task: "Add Dockerfile, compose.yaml and .dockerignore"
Task: "Add .gitignore in .gitignore"
Task: "Add repository README with Docker Compose commands in README.md"

# Launch foundational helpers together after setup:
Task: "Implement EngineError in src/errors/EngineError.js"
Task: "Implement lifecycle state constants in src/engine/LifecycleState.js"
Task: "Implement config normalization in src/config/EngineConfig.js"
Task: "Implement time service in src/time/TimeService.js"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Run `tests/integration/engine-init.test.js` independently
5. Demonstrate initialization with `examples/minimal-demo/` once Story 3 is added

### Incremental Delivery

1. Setup + Foundational → Foundation ready
2. Add US1 → Validate initialization → MVP config/runtime slice
3. Add US2 → Validate configuration behavior
4. Add US3 → Validate live loop → first playable increment
5. Add US4 through US8 in priority order → validate each checkpoint
6. Polish → full validation via `quickstart.md`

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup and Foundational together
2. Developer A: US1 and US2
3. Developer B: US3, US4 and US5
4. Developer C: US6, US7 and US8
5. Integrate at each story checkpoint; do not merge a story with failing tests

---

## Notes

- [P] tasks touch different files and have no unresolved dependencies
- [Story] labels map tasks to spec.md user stories for traceability
- Each user story has an independent test criterion and checkpoint
- Tests fail before implementation as required by the project constitution
- Commit after each task or logical group
- Stop at any checkpoint to validate the story independently
- Verify constrained field citations against `data-model.md` before implementation
