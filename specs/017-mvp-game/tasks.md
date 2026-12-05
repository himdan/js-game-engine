---
description: "Task list for MVP game feature implementation"
---

# Tasks: MVP Game

**Input**: Design documents from `/specs/017-mvp-game/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Write tests first, confirm they fail, then implement.

**Organization**: Tasks grouped by user story in priority order from spec.md.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Required in user story phases (US1-US3)
- Every task includes an exact file path

## Path Conventions

- Example: `examples/mvp-game/` at repository root
- Source/tests: `src/`, `tests/` at repository root
- Documentation: `specs/017-mvp-game/`

---

## Phase 1: Setup (Shared Infrastructure)

- [ ] T001 Verify spec/plan/research/data-model/contracts/quickstart alignment on public-API-only boundary, controls, determinism, and no-core-change requirement in `specs/017-mvp-game/`
- [ ] T002 [P] Run baseline engine integration tests in Docker: `docker compose run --rm engine-tests node --test tests/integration/engine-loop.test.js tests/integration/scene-frame.test.js`

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: Complete before user story work.

- [ ] T003 Create deterministic demo fake capabilities and fixtures in `tests/fakes/mvp-game-fixtures.js`
- [ ] T004 [P] Create public-API-only browser capability adapters in `examples/mvp-game/capabilities.js`
- [ ] T005 [P] Create headless harness scaffolding with fixed delta and scripted input in `examples/mvp-game/test-harness.js`
- [ ] T006 [P] Create demo scene definition builder using public APIs in `examples/mvp-game/game.js`
- [ ] T007 Create static example page shell in `examples/mvp-game/index.html`

**Checkpoint**: Foundation ready; user story implementation can begin.

---

## Phase 3: User Story 1 - Play the Integrated Demo (Priority: P1) 🎯 MVP

**Goal**: Integrated playable demo with movement, physics, camera, assets, and rendering via public APIs.

**Independent Test**: Headless harness drives a scripted play session and asserts state/observations/render commands.

**FR coverage**: FR-001, FR-003, FR-004, FR-005.

### Tests for User Story 1

> Write these tests first and confirm they fail before implementation.

- [ ] T008 [P] [US1] Add headless scene/movement/collision/pickup tests (FR-001, FR-004) in `tests/integration/mvp-game.test.js`
- [ ] T009 [P] [US1] Add camera-follow and screen-space HUD render command tests (FR-004) in `tests/integration/mvp-game.test.js`
- [ ] T010 [P] [US1] Add fake-asset load and missing-asset fallback tests (FR-005, FR-008) in `tests/integration/mvp-game.test.js`

### Implementation for User Story 1

- [ ] T011 [US1] Implement game state/status machine per `data-model.md` in `examples/mvp-game/game.js`
- [ ] T012 [US1] Wire Engine/Scene/Entity/components/Transform setup through public APIs in `examples/mvp-game/game.js`
- [ ] T013 [US1] Wire Input mapping, Camera follow, Asset load, Physics bodies, and Renderables through public APIs in `examples/mvp-game/game.js`
- [ ] T014 [US1] Wire browser page bootstrap and capability injection in `examples/mvp-game/main.js`
- [ ] T015 [US1] Export deterministic harness functions for tests from `examples/mvp-game/test-harness.js`

**Checkpoint**: US1 independently testable; demo is playable and headless-drivable.

---

## Phase 4: User Story 2 - Understand and Reproduce the Demo (Priority: P1)

**Goal**: Documented controls and byte-identical deterministic runs.

**Independent Test**: Repeat scripted runs and compare serialized output; read controls documentation.

**FR coverage**: FR-002, FR-003, FR-008.

### Tests for User Story 2

> Write these tests first and confirm they fail before implementation.

- [ ] T016 [P] [US2] Add two-run determinism comparison tests (FR-003, SC-002) in `tests/integration/mvp-game-determinism.test.js`
- [ ] T017 [P] [US2] Add blur/pause/restart and subsystem-absent edge tests (FR-008) in `tests/integration/mvp-game-determinism.test.js`
- [ ] T018 [P] [US2] Add controls-documentation presence/consistency test (FR-002) in `tests/integration/mvp-game.test.js`

### Implementation for User Story 2

- [ ] T019 [US2] Implement fixed-step accumulator with bounded catch-up in `examples/mvp-game/test-harness.js`
- [ ] T020 [US2] Implement scripted input frame ordering and held-action release semantics per `contracts/determinism.md` in `examples/mvp-game/test-harness.js`
- [ ] T021 [US2] Write controls, goal, and architecture documentation in `examples/mvp-game/README.md`

**Checkpoint**: US2 independently testable; behavior is reproducible and documented.

---

## Phase 5: User Story 3 - No Core Coupling and Compatibility (Priority: P2)

**Goal**: Public-only imports, no core changes, full suite compatibility.

**Independent Test**: Import audit, scope diff check, full Docker test run.

**FR coverage**: FR-006, FR-007, FR-009, FR-010.

### Tests for User Story 3

> Write these tests first and confirm they fail before implementation.

- [ ] T022 [P] [US3] Add public-export-only import audit test (FR-006, SC-003) in `tests/integration/mvp-game.test.js`
- [ ] T023 [P] [US3] Add `engine.info` unchanged and no-private-module dependency tests (FR-007) in `tests/integration/mvp-game.test.js`
- [ ] T024 [P] [US3] Add no-runtime-dependency assertion for example files (FR-006) in `tests/integration/mvp-game-determinism.test.js`

### Implementation for User Story 3

- [ ] T025 [US3] Fix any import-boundary violations in `examples/mvp-game/game.js` and `examples/mvp-game/main.js`
- [ ] T026 [US3] Ensure all example sources avoid direct DOM/network calls except capability adapters in `examples/mvp-game/capabilities.js`
- [ ] T027 [US3] Confirm zero changes to `src/` and `engine.info` behavior while integrating the example

**Checkpoint**: US3 independently testable; public-only boundary verified.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [ ] T028 [P] Add the demo entry to the existing demo list in `README.md` and add ADR at `docs/adr/0017-mvp-game.md`
- [ ] T029 Run full Docker validation and zero-runtime-dependency verification: `docker compose run --rm engine-tests npm test`

---

## Dependencies & Execution Order

- Phase 2 blocks all user stories.
- US1 (P1) → playable demo; US2 (P1) depends on US1; US3 (P2) depends on US1-US2.
- Tests must fail before implementation; checkpoints gate progression.
- Parallel: T002, T004-T007; US1 tests T008-T010; US2 tests T016-T018; US3 tests T022-T024.

## Implementation Strategy

1. Setup + Foundational → scaffolding ready.
2. US1 → playable integrated demo (MVP).
3. US2 → controls documentation and determinism.
4. US3 → public-only boundary and compatibility.
5. Polish → docs, ADR, full Docker validation.

## Notes

- All validation runs in Docker; no host Node/npm install.
- No core source changes are permitted for this feature.
- Browser capability adapters are the only DOM-touching code in the example.
