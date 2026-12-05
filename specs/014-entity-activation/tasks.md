---
description: "Task list for entity activation feature implementation"
---

# Tasks: Entity Activation

**Input**: Design documents from `/specs/014-entity-activation/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Write tests first, confirm they fail, then implement.

**Organization**: Tasks grouped by user story in priority order from spec.md.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Required in user story phases (US1-US3)
- Every task includes an exact file path

## Path Conventions

- Source: `src/`, `tests/` at repository root
- Documentation: `specs/014-entity-activation/`

---

## Phase 1: Setup (Shared Infrastructure)

- [ ] T001 Verify spec/plan/research/data-model/contracts/quickstart alignment on strict booleans, lifecycle retention, error codes, and 004 compatibility in `specs/014-entity-activation/`
- [ ] T002 [P] Run baseline 004 entity/scene tests in Docker: `docker compose run --rm engine-tests node --test tests/unit/entity.test.js tests/integration/entity-scene.test.js`

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: Complete before user story work.

- [ ] T003 Add active default and state constants in `src/entity/config.js`
- [ ] T004 [P] Create `EntityError` and `ENTITY_ERROR_CODES` per `contracts/errors.md` in `src/errors/EntityError.js`
- [ ] T005 [P] Add active field to frozen entity/snapshot builders in `src/entity/Entity.js`
- [ ] T006 [P] Add strict boolean and target validation helpers in `src/entity/EntityValidation.js`
- [ ] T007 [P] Create frozen diagnostics builder and entity fixtures in `src/entity/EntityDiagnostics.js` and `tests/fakes/entity-fixtures.js`
- [ ] T008 Additive public exports in `src/index.js`

**Checkpoint**: Foundation ready; user story implementation can begin.

---

## Phase 3: User Story 1 - Activate and Deactivate Entities (Priority: P1) 🎯 MVP

**Goal**: Strict, idempotent activation control with frozen snapshots.

**Independent Test**: Toggle active state, read snapshots and `isActive`, verify preservation of all other entity state.

**FR coverage**: FR-001, FR-002, FR-003, FR-004, FR-005, FR-010.

### Tests for User Story 1

> Write these tests first and confirm they fail before implementation.

- [ ] T009 [P] [US1] Add default-active, toggle, snapshot, and state-preservation tests (FR-001, FR-003, FR-004, FR-005) in `tests/unit/entity-activation.test.js`
- [ ] T010 [P] [US1] Add strict boolean, invalid target, and idempotence tests (FR-001, FR-010) in `tests/unit/entity-activation.test.js`
- [ ] T011 [P] [US1] Add `EntityError` code/phase/field tests (FR-006) in `tests/unit/entity-errors.test.js`

### Implementation for User Story 1

- [ ] T012 [US1] Implement `setActive` with strict boolean validation and atomic mutation in `src/entity/EntityManager.js`
- [ ] T013 [US1] Implement `isActive` and extend `getState` snapshot with frozen `active` field in `src/entity/EntityManager.js`
- [ ] T014 [US1] Record activation operation/failure diagnostics in `src/entity/EntityManager.js`
- [ ] T015 [US1] Export activation API and errors while keeping existing exports stable in `src/index.js`

**Checkpoint**: US1 independently testable; activation works for live entities.

---

## Phase 4: User Story 2 - Lifecycle-Safe Semantics (Priority: P1)

**Goal**: Scene/engine lifecycle, destruction, and disposal behave predictably.

**Independent Test**: Drive scene/engine transitions with active and inactive entities and verify retention and rejection behavior.

**FR coverage**: FR-005, FR-006, FR-008.

### Tests for User Story 2

> Write these tests first and confirm they fail before implementation.

- [ ] T016 [P] [US2] Add scene suspend/resume active-state retention tests (FR-005) in `tests/integration/entity-scene.test.js`
- [ ] T017 [P] [US2] Add destroyed/foreign/unknown target rejection tests (FR-006) in `tests/unit/entity-errors.test.js`
- [ ] T018 [P] [US2] Add engine pause/resume/dispose activation safety tests (FR-006, FR-008) in `tests/integration/entity-scene.test.js`

### Implementation for User Story 2

- [ ] T019 [US2] Ensure scene suspend/resume does not mutate `active` in `src/scene/Scene.js`
- [ ] T020 [US2] Ensure destroy/dispose retire activation access with stable errors in `src/entity/EntityManager.js`
- [ ] T021 [US2] Verify no `engine.info` changes from lifecycle mapping in `src/engine/Engine.js`

**Checkpoint**: US2 independently testable; lifecycle contracts pass.

---

## Phase 5: User Story 3 - Diagnostics, Snapshots, and Compatibility (Priority: P2)

**Goal**: Frozen observational diagnostics and unchanged 004 behavior.

**Independent Test**: Soak reads, run 004 suites unchanged, verify exports.

**FR coverage**: FR-007, FR-009.

### Tests for User Story 3

> Write these tests first and confirm they fail before implementation.

- [ ] T022 [P] [US3] Add diagnostics freeze/observational/read-after-dispose tests (FR-007) in `tests/unit/diagnostics-entity.test.js`
- [ ] T023 [P] [US3] Add 004 compatibility and zero-dependency export tests (FR-008, FR-009) in `tests/unit/entity.test.js`
- [ ] T024 [P] [US3] Add 10,000-read soak with no state mutation assertions (SC-004) in `tests/integration/entity-activation-soak.test.js`

### Implementation for User Story 3

- [ ] T025 [US3] Finalize diagnostics caching and active/inactive counts in `src/entity/EntityDiagnostics.js`
- [ ] T026 [US3] Harden error paths for disposed manager and foreign targets in `src/entity/EntityManager.js`

**Checkpoint**: US3 independently testable; diagnostics/compatibility contracts pass.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [ ] T027 [P] Update documentation in `README.md` and add ADR at `docs/adr/0014-entity-activation.md`
- [ ] T028 Run full Docker validation and zero-runtime-dependency verification: `docker compose run --rm engine-tests npm test`

---

## Dependencies & Execution Order

- Phase 2 blocks all user stories.
- US1 (P1) → activation API; US2 (P1) depends on US1; US3 (P2) depends on US1-US2.
- Tests must fail before implementation; checkpoints gate progression.
- Parallel: T002, T004-T007; US1 tests T009-T011; US2 tests T016-T018; US3 tests T022-T024.

## Implementation Strategy

1. Setup + Foundational → foundation ready.
2. US1 → activation API (MVP).
3. US2 → lifecycle-safe semantics.
4. US3 → diagnostics and 004 compatibility.
5. Polish → docs, ADR, full Docker validation.

## Notes

- All validation runs in Docker; no host Node/npm install.
- 004 contracts and `engine.info` remain unchanged.
- Activation is per entity; no hierarchy propagation.
