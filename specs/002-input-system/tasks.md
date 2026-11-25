# Tasks: Input System

**Input**: Design documents from `/specs/002-input-system/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Test tasks are included because FR-017 requires deterministic verification from a controlled event source, the success criteria require measurable verification, and `contracts/testability.md` defines the required fakes and scenarios. Tests are written first and must fail before implementation.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Single project**: `src/`, `tests/` at repository root
- Input code lives in `src/input/`; error code in `src/errors/InputError.js`
- Tests live in `tests/unit/` and `tests/integration/`; fakes in `tests/fakes/`
- Browser demo lives in `examples/input-demo/`

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create the module layout and verify the Docker-only environment without adding dependencies.

- [ ] T001 Create input module directory and implement the supported control vocabulary plus empty-binding defaults in `src/input/config.js`, covering `data-model.md` `Control.kind` and the control forms in `contracts/bindings.md`; do not add runtime dependencies
- [ ] T002 [P] Verify `compose.yaml`, `package.json` and `scripts/serve.js` run the existing test and demo commands from `quickstart.md` unchanged; record no new npm packages in `package.json`
- [ ] T003 [P] Verify `src/index.js` needs no Setup change and leave its imports untouched; public input exports (`InputController`, `InputError`) are added in T009 after the `InputController` skeleton exists, per `contracts/input-api.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Build the shared error, event, binding and snapshot primitives that every user story needs.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T004 Implement `src/errors/InputError.js` with the stable codes from `contracts/errors.md`, extending the `EngineError` shape in `src/errors/EngineError.js` and carrying `code`, `message`, `phase` and optional `field` per R-005
- [ ] T005 [P] Implement binding normalization and validation in `src/input/BindingSet.js`, honoring `data-model.md` `Action.name`, `Action.controls`, `Action.keyboardOnly`, `Binding Set.actions`, `Binding Set.keyboardOnly`, `Binding Set.normalized` and `Validation Diagnostic.code`, `Validation Diagnostic.message`, `Validation Diagnostic.field`
- [ ] T006 [P] Implement ordered event buffering in `src/input/InputEventQueue.js` per `data-model.md` `Input Event.kind`, `Input Event.control`, `Input Event.sequence` and `Input Event.position`, sorting by ascending `sequence` with ties by arrival order and never using timestamps per R-009 and the Edge Cases section
- [ ] T007 [P] Implement the frozen snapshot builder in `src/input/InputSnapshot.js` per `data-model.md` `Input Snapshot.state`, `Input Snapshot.actions`, `Input Snapshot.pointer`, `Input Snapshot.touches` and `Action.active`, `Action.pressed`, `Action.released`, using the field set in `contracts/snapshot.md`
- [ ] T008 [P] Implement `tests/fakes/FakeEventSource.js` and `tests/fakes/FakeInputSurface.js` with the members and deterministic event options defined in `contracts/testability.md`, including an injectable `capabilities` set that can omit a required facility for R-015 tests
- [ ] T009 Create a minimal `src/input/InputController.js` skeleton (constructor storing the normalized binding set from `src/input/BindingSet.js` and state `DETACHED` per `data-model.md` Lifecycle State) and export `InputController` and `InputError` from `src/index.js` per `contracts/input-api.md`; keep all engine and feature 001 tests passing

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Read a Coherent Input Snapshot (Priority: P1) 🎯 MVP

**Goal**: Game logic reads one consistent, frozen view of all configured actions per cycle that cannot change while it is being read.

**Independent Test**: Configure two actions with different controls, simulate presses and releases, and read each cycle's snapshot. Verify both held actions appear together, the snapshot is unchanged when events arrive mid-cycle, inactive actions report `false`, and diagnostics list bindings and snapshot fields.

### Tests for User Story 1

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T010 [P] [US1] Write `tests/unit/snapshot.test.js` covering frozen snapshots, two simultaneous held actions, inactive actions and mid-cycle immutability per `contracts/snapshot.md`
- [ ] T011 [P] [US1] Write `tests/integration/input-snapshot.test.js` using `tests/fakes/FakeEventSource.js` and `tests/fakes/FakeInputSurface.js` to verify coherent reads across successive cycles (FR-002, FR-003, SC-003)

### Implementation for User Story 1

- [ ] T012 [US1] Complete the T009 `src/input/InputController.js` skeleton with read-only `state` and `snapshot` properties and `beginCycle()` publishing, using `data-model.md` `Input Snapshot.state`, `Input Snapshot.cycleNumber` and the `DETACHED` value of `data-model.md` Lifecycle State
- [ ] T013 [US1] Implement `src/input/InputController.js` diagnostics exposing active bindings, bound controls and snapshot fields per FR-019 and `contracts/input-api.md`
- [ ] T014 [US1] Verify in `src/input/InputController.js` that a published snapshot survives new events and external writes without mutating controller state, per `contracts/snapshot.md`

**Checkpoint**: User Story 1 is fully functional and testable independently.

---

## Phase 4: User Story 2 - Detect Single-Action Presses and Releases (Priority: P1)

**Goal**: Press and release transitions are delivered exactly once in order and cleared after delivery, with auto-repeat ignored.

**Independent Test**: Simulate a press, repeated signals while held, and a release across cycles; verify one press edge and one release edge, no repeats, and both edges when press and release occur between two cycles.

### Tests for User Story 2

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T015 [P] [US2] Write `tests/unit/edges.test.js` covering once-only edges, ignored auto-repeat, press-and-release between cycles, simultaneous presses on one action, edge clearing and out-of-order synthetic events ordered by `sequence` with repeated timestamps per FR-004, FR-005 and the Edge Cases section
- [ ] T016 [P] [US2] Write `tests/integration/input-edges.test.js` using `tests/fakes/FakeEventSource.js` to verify edge ordering and absence of stale edges across cycles (SC-001)

### Implementation for User Story 2

- [ ] T017 [US2] Implement held-state transition and edge derivation in `src/input/InputEventQueue.js` and `src/input/InputController.js`, populating `data-model.md` `Action.pressed` and `Action.released` with arrival-ordered, once-only edges per R-009
- [ ] T018 [US2] Implement post-publication edge clearing in `src/input/InputController.js` so edges are never re-delivered, per `contracts/snapshot.md`

**Checkpoint**: User Stories 1 and 2 both work independently.

---

## Phase 5: User Story 3 - Bind Logical Actions to Controls (Priority: P1)

**Goal**: Games define named actions and remappable controls, with validated export/import and no game-specific defaults.

**Independent Test**: Bind two controls to one action and verify either activates it; replace a binding while its old control is held and verify no phantom action; export and import the set; reject conflicts, unknown controls, malformed names and keyboard-only violations with actionable errors.

### Tests for User Story 3

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T019 [P] [US3] Write `tests/unit/bindings.test.js` covering all validation rules, empty defaults, export/import round trip, failed import atomicity and actionable error content per `contracts/bindings.md` and `contracts/errors.md`
- [ ] T020 [P] [US3] Write `tests/integration/input-bindings.test.js` using `tests/fakes/FakeEventSource.js` to verify remapping within one cycle with no phantom held state (FR-020, SC-004)

### Implementation for User Story 3

- [ ] T021 [US3] Implement `setBindings()`, `exportBindings()` and `importBindings()` in `src/input/BindingSet.js` and `src/input/InputController.js` with atomic validate-then-apply behavior, citing `data-model.md` `Binding Set.actions`, `Binding Set.keyboardOnly`, `Binding Set.diagnostics`, `Binding Set.normalized`, `Action.name`, `Action.controls`, `Action.keyboardOnly`, `Validation Diagnostic.code`, `Validation Diagnostic.message` and `Validation Diagnostic.field`, and adding no constraint beyond R-003 or R-014
- [ ] T022 [US3] Implement conflict rejection and keyboard-only enforcement in `src/input/BindingSet.js`, naming both conflicting actions per FR-023 and the affected action per FR-024, with codes from `contracts/errors.md`
- [ ] T023 [US3] Ensure `src/input/InputController.js` re-derives active state after binding changes within one cycle so removed controls cannot leave phantom actions, per SC-004 and R-014
- [ ] T024 [US3] Verify empty binding behavior in `src/input/config.js` and `src/input/InputController.js`: no actions reported and no game-specific defaults per FR-008

**Checkpoint**: User Stories 1, 2 and 3 all work independently.

---

## Phase 6: User Story 4 - Track Keyboard State Reliably (Priority: P2)

**Goal**: Keyboard bindings use physical key identity and all keyboard state clears on focus loss or tab suspension without stale edges.

**Independent Test**: Hold a bound key, simulate focus loss and tab suspension, verify inactive actions with no stale held state or edges, restore focus and verify a fresh press produces a new edge; also verify multiple held keys release independently.

### Tests for User Story 4

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T025 [P] [US4] Write `tests/unit/keyboard.test.js` covering physical key identity, layout independence and independent multi-key release per FR-009 and FR-015
- [ ] T026 [P] [US4] Write `tests/integration/input-focus.test.js` using `tests/fakes/FakeEventSource.js` to verify focus loss and tab suspension clear state with zero stale edges (FR-010, SC-002)

### Implementation for User Story 4

- [ ] T027 [US4] Implement `src/input/KeyboardSource.js` tracking keys by stable physical identity and `data-model.md` `Control.identity` and `Control.held`, ignoring character values and layout translations per R-002
- [ ] T028 [US4] Implement silent interruption clearing in `src/input/InputController.js` for `data-model.md` `Input Event.kind` interrupt events, handling focus and visibility sources per R-007 without synthesizing press edges

**Checkpoint**: User Stories 1–4 work independently.

---

## Phase 7: User Story 5 - Track Pointer State in Surface Coordinates (Priority: P2)

**Goal**: Pointer position and button state are expressed in logical surface coordinates with an explicit inside flag, independent of display scaling.

**Independent Test**: Move the pointer to known relative locations at two logical surface sizes and verify coordinates within one logical pixel; press and release a bound button for one edge each; leave the surface and verify `inside: false`, no held button and a release edge; move without pressing and verify position changes only.

### Tests for User Story 5

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T029 [P] [US5] Write `tests/unit/pointer.test.js` covering coordinate translation at two scales, no clamping, inside flag and button edges per FR-011 and SC-006
- [ ] T030 [P] [US5] Write `tests/integration/input-pointer.test.js` using `tests/fakes/FakeInputSurface.js` to verify pointer-exit release edges and movement-only snapshots per `contracts/snapshot.md`

### Implementation for User Story 5

- [ ] T031 [US5] Implement `src/input/PointerSource.js` translating raw positions through surface bounds into `data-model.md` `Input Snapshot.pointer` and reading `data-model.md` `Input Event.position` values, reporting out-of-surface coordinates without clamping per R-008
- [ ] T032 [US5] Implement pointer-exit handling in `src/input/InputController.js` that marks the pointer outside, clears held buttons and emits release edges for held buttons per `contracts/snapshot.md`

**Checkpoint**: User Stories 1–5 work independently.

---

## Phase 8: User Story 6 - Attach, Suspend and Dispose Input Cleanly (Priority: P2)

**Goal**: Input follows engine lifecycle with no processing while paused or stopped, no stale state on resume, and no listeners after disposal.

**Independent Test**: Attach input to an engine, start and pause it, deliver events while paused, suspend and resume, then dispose. Verify no edges while paused, no held state after resume, zero listeners after dispose, and `INPUT_DISPOSED` on every later operation.

### Tests for User Story 6

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T033 [P] [US6] Write `tests/unit/lifecycle-input.test.js` covering all `data-model.md` Lifecycle State transitions, listener counts, terminal disposal errors and `CAPABILITY_UNAVAILABLE` from `attach()` with the missing facility named per FR-014, FR-015, FR-016 and R-015
- [ ] T034 [P] [US6] Write `tests/integration/input-engine.test.js` verifying `attachInput()` registration, lifecycle mapping and frame order per `contracts/engine-integration.md`, including a failed engine `initialize()` that leaves input `DETACHED`

### Implementation for User Story 6

- [ ] T035 [US6] Implement `attach()`, `suspend()`, `resume()` and `dispose()` in `src/input/InputController.js` per `data-model.md` Lifecycle State and R-011; in `attach()`, detect required platform facilities through the injected sources and reject with `CAPABILITY_UNAVAILABLE` naming the missing facility per R-015 and `contracts/errors.md`
- [ ] T036 [US6] Add `attachInput(controller)` to `src/engine/Engine.js` and lifecycle mapping for initialize, start, pause, resume, stop and dispose per `contracts/engine-integration.md`, without adding a configuration key
- [ ] T037 [US6] Add `beginCycle()` immediately before the update hook in `src/engine/GameLoop.js`, keeping feature 001 behavior identical when no controller is attached per `contracts/engine-integration.md`

**Checkpoint**: User Stories 1–6 work independently.

---

## Phase 9: User Story 7 - Use Touch Contacts as Input (Priority: P3)

**Goal**: Simultaneous touch contacts are tracked independently, bindable to actions, and cancelled contacts clear only themselves.

**Independent Test**: Start two contacts, bind one to an action and verify no cross-talk; begin and end the bound contact for one press and one release edge; cancel the other contact and verify only it clears.

### Tests for User Story 7

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [ ] T038 [P] [US7] Write `tests/unit/touch.test.js` covering independent contacts, begin/end edges and cancellation per FR-013, using `data-model.md` `Touch Contact.id`, `Touch Contact.active`, `Touch Contact.phase` and `Touch Contact.position`
- [ ] T039 [P] [US7] Write `tests/integration/input-touch.test.js` using `tests/fakes/FakeEventSource.js` to verify two simultaneous contacts with no cross-talk per SC-007

### Implementation for User Story 7

- [ ] T040 [US7] Implement `src/input/TouchSource.js` tracking contacts by platform identifier and populating `data-model.md` `Touch Contact.id`, `Touch Contact.active`, `Touch Contact.phase`, `Touch Contact.position` and `Input Snapshot.touches`, with no artificial contact cap per R-010
- [ ] T041 [US7] Wire touch contacts into `src/input/InputController.js` and `src/input/BindingSet.js` so `touch:` identities use the same held and edge rules as keyboard and pointer controls per FR-012 and `contracts/bindings.md`

**Checkpoint**: All user stories are independently functional.

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: Demonstration, documentation, performance evidence and final validation.

- [ ] T042 [P] Create `examples/input-demo/index.html` and `examples/input-demo/main.js` using only the public API from `contracts/input-api.md`, showing keyboard, pointer and touch actions plus pause and dispose controls
- [ ] T043 [P] Document input setup, bindings, lifecycle and Docker validation commands in `README.md` using `quickstart.md` as the reference
- [ ] T044 Implement `tests/integration/input-soak.test.js` running 10,000 cycles with 50 configured actions to verify once-only edges, mean per-cycle input processing under 0.167 ms (1 percent of the 16.67 ms frame budget in SC-008) and stable allocation counts per `contracts/testability.md`
- [ ] T045 Audit `src/input/` and `src/index.js` to confirm zero runtime dependencies and no imports from renderer, physics, scene or entity modules, per FR-018 and the constitution
- [ ] T046 Run full validation from `quickstart.md`: `docker compose run --rm engine-tests npm test`, the soak test, syntax checks and HTTP checks for `examples/input-demo/` using the existing `scripts/serve.js`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories
- **User Stories (Phases 3–9)**: Each depends only on Foundational completion; they can proceed in priority order or in parallel
- **Polish (Phase 10)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational — no dependencies on other stories
- **User Story 2 (P1)**: Can start after Foundational — builds on the shared event queue and snapshot primitives, not on another story's code
- **User Story 3 (P1)**: Can start after Foundational — builds on shared binding primitives, not on another story's code
- **User Story 4 (P2)**: Can start after Foundational — keyboard source and interruption clearing are isolated modules
- **User Story 5 (P2)**: Can start after Foundational — pointer source and surface injection are isolated modules
- **User Story 6 (P2)**: Can start after Foundational — lifecycle methods and engine integration touch shared files, so coordinate this story with any concurrent story work
- **User Story 7 (P3)**: Can start after Foundational — touch source is isolated; binding integration is limited to declared `touch:` identities

### Within Each User Story

- Tests are written first and must fail before implementation
- Entity or source modules precede controller wiring
- Core implementation precedes integration verification
- Story checkpoint must pass before moving to the next priority

### Parallel Opportunities

- T002 and T003 can run in parallel during Setup
- T004–T008 can largely run in parallel in Foundational (T009 waits for T004–T008)
- Test pairs within each story phase (for example T010/T011, T015/T016) can run in parallel
- User Stories 1, 2, 3, 4, 5 and 7 can be worked on in parallel once Foundational completes; User Story 6 shares `InputController.js`, `Engine.js` and `GameLoop.js`, so it should not be edited concurrently with those files
- T042, T043 and T044 can run in parallel during Polish

---

## Parallel Example: User Story 1

```bash
# Launch both US1 tests together:
Task: "Write tests/unit/snapshot.test.js covering frozen snapshots, two simultaneous held actions, inactive actions and mid-cycle immutability"
Task: "Write tests/integration/input-snapshot.test.js verifying coherent reads across successive cycles"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Run `tests/unit/snapshot.test.js` and `tests/integration/input-snapshot.test.js` independently
5. Demo the coherent snapshot behavior if ready

### Incremental Delivery

1. Setup + Foundational → shared primitives ready
2. Add User Story 1 → validate independently → MVP
3. Add User Story 2 → validate edge behavior → demo
4. Add User Story 3 → validate bindings → demo
5. Add User Stories 4–6 → validate reliability, pointer and lifecycle → demo
6. Add User Story 7 → validate multi-touch → full feature
7. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Stories 1 and 2
   - Developer B: User Story 3
   - Developer C: User Stories 4 and 5
   - Developer D: User Story 7
   - User Story 6 is assigned to one developer because it edits shared lifecycle files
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
