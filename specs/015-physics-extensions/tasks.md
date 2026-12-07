---
description: "Task list for physics extensions feature implementation"
---

# Tasks: Physics Extensions

**Input**: Design documents from `/specs/015-physics-extensions/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Write tests first, confirm they fail, then implement.

**Organization**: Tasks grouped by user story in priority order from spec.md.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Required in user story phases (US1-US3)
- Every task includes an exact file path

## Path Conventions

- Source: `src/`, `tests/` at repository root
- Documentation: `specs/015-physics-extensions/`

---

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 Verify spec/plan/research/data-model/contracts/quickstart alignment on integration formula, defaults, masks, trigger semantics, event flow, and 008/009 compatibility in `specs/015-physics-extensions/`
- [x] T002 [P] Run baseline 008/009 physics tests in Docker: `docker compose run --rm engine-tests node --test tests/unit/physics.test.js tests/integration/physics-engine.test.js`

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: Complete before user story work.

- [x] T003 Add physics defaults, gravity config, and layer constants in `src/physics/config.js`
- [x] T004 [P] Create `PhysicsError` and `PHYSICS_ERROR_CODES` per `contracts/errors.md` in `src/errors/PhysicsError.js`
- [x] T005 [P] Extend body records/snapshots with extended fields in `src/physics/PhysicsBody.js`
- [x] T006 [P] Add delta/config/layer validation and unsupported-feature rejection in `src/physics/PhysicsValidation.js`
- [x] T007 [P] Create frozen diagnostics builder and deterministic physics fixtures in `src/physics/PhysicsDiagnostics.js` and `tests/fakes/physics-fixtures.js`
- [x] T008 Additive public exports in `src/index.js`

**Checkpoint**: Foundation ready; user story implementation can begin.

---

## Phase 3: User Story 1 - Extended Physical Bodies and Deterministic Stepping (Priority: P1) 🎯 MVP

**Goal**: Acceleration, gravity, friction stepping with default compatibility.

**Independent Test**: Fixed-delta runs with configured and default bodies; assert velocity/position formulas and 008/009 baseline equality.

**FR coverage**: FR-001, FR-002, FR-003, FR-009.

### Tests for User Story 1

> Write these tests first and confirm they fail before implementation.

- [x] T009 [P] [US1] Add acceleration/gravity/friction integration tests (FR-001, FR-002) in `tests/unit/physics-extensions.test.js`
- [x] T010 [P] [US1] Add default-step compatibility tests against 008/009 baseline (FR-003) in `tests/unit/physics.test.js`
- [x] T011 [P] [US1] Add invalid delta/config atomic rejection tests (FR-009) in `tests/unit/physics-errors.test.js`

### Implementation for User Story 1

- [x] T012 [US1] Implement effective acceleration and damping in `src/physics/PhysicsMath.js`
- [x] T013 [US1] Wire extended config into `step(delta)` while preserving existing steps in `src/physics/PhysicsManager.js`
- [x] T014 [US1] Record step diagnostics with last delta and step count in `src/physics/PhysicsManager.js`
- [x] T015 [US1] Export extended physics config helpers in `src/index.js`

**Checkpoint**: US1 independently testable; stepping is deterministic and compatible.

---

## Phase 4: User Story 2 - Point Collision, Layers, and Trigger Areas (Priority: P1)

**Goal**: Point queries, symmetric layer filtering, trigger-only overlaps.

**Independent Test**: Query boundaries, filter pairs, and verify trigger overlaps do not change body state.

**FR coverage**: FR-004, FR-005, FR-006, FR-011.

### Tests for User Story 2

> Write these tests first and confirm they fail before implementation.

- [x] T016 [P] [US2] Add point boundary and frozen result tests (FR-004) in `tests/unit/physics-extensions.test.js`
- [x] T017 [P] [US2] Add layer/mask symmetric filtering tests (FR-005) in `tests/unit/physics-extensions.test.js`
- [x] T018 [P] [US2] Add trigger overlap/no-response tests (FR-006) in `tests/unit/physics-extensions.test.js`
- [x] T019 [P] [US2] Add unsupported polygon/CCD field rejection tests (FR-011) in `tests/unit/physics-errors.test.js`

### Implementation for User Story 2

- [x] T020 [US2] Implement point-in-rectangle/circle checks with inclusive boundary in `src/physics/PhysicsMath.js`
- [x] T021 [US2] Implement symmetric layer/mask pair filtering in `src/physics/CollisionDetector.js`
- [x] T022 [US2] Implement trigger observation reporting without response in `src/physics/CollisionDetector.js`
- [x] T023 [US2] Reject unsupported polygon/partitioning/CCD fields atomically in `src/physics/PhysicsValidation.js`

**Checkpoint**: US2 independently testable; queries and triggers work deterministically.

---

## Phase 5: User Story 3 - Collision Events, Diagnostics, and Compatibility (Priority: P2)

**Goal**: Optional 012 event publication, frozen diagnostics, unchanged 008/009 contracts.

**Independent Test**: Attach fake 012 manager, verify event types/payloads/order; detach and verify observation still works; soak determinism.

**FR coverage**: FR-007, FR-008, FR-010, FR-012.

### Tests for User Story 3

> Write these tests first and confirm they fail before implementation.

- [x] T024 [P] [US3] Add collision/trigger event publication tests with fake 012 manager (FR-007) in `tests/integration/physics-events.test.js`
- [x] T025 [P] [US3] Add detached-manager and queue-full failure containment tests (FR-007, FR-008) in `tests/integration/physics-events.test.js`
- [x] T026 [P] [US3] Add 1,000-run determinism and diagnostics freeze soak tests (SC-001, SC-006) in `tests/integration/physics-soak.test.js`

### Implementation for User Story 3

- [x] T027 [US3] Publish frozen collision/trigger events via `engine.events` in `src/physics/PhysicsManager.js` and `src/engine/Engine.js`
- [x] T028 [US3] Finalize diagnostics caching, event/observation counts, and failure records in `src/physics/PhysicsDiagnostics.js`
- [x] T029 [US3] Verify `engine.info`, 008/009 observation shapes, and public exports remain compatible in `src/engine/Engine.js` and `src/index.js`

**Checkpoint**: US3 independently testable; events/diagnostics/compatibility contracts pass.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [x] T030 [P] Update documentation in `README.md` and add ADR at `docs/adr/0015-physics-extensions.md`
- [x] T031 Run full Docker validation and zero-runtime-dependency verification: `docker compose run --rm engine-tests npm test`

---

## Dependencies & Execution Order

- Phase 2 blocks all user stories.
- US1 (P1) → stepping; US2 (P1) depends on US1 body model; US3 (P2) depends on US2 detection and 012 availability.
- Tests must fail before implementation; checkpoints gate progression.
- Parallel: T002, T004-T007; US1 tests T009-T011; US2 tests T016-T019; US3 tests T024-T026.

## Implementation Strategy

1. Setup + Foundational → foundation ready.
2. US1 → deterministic extended stepping (MVP).
3. US2 → point queries, layers, triggers.
4. US3 → events, diagnostics, compatibility.
5. Polish → docs, ADR, full Docker validation.

## Notes

- All validation runs in Docker; no host Node/npm install.
- `step(delta)` remains the only simulation entry point.
- No polygon, spatial partitioning, or CCD in this increment.
