# Tasks: Physics Response

**Input**: Design documents from `/specs/009-physics-response/`  
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required by spec/constitution - tests first, confirm fail, then implement.

**Organization**: Tasks grouped by user story for independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: User story label (US1-US4)
- Include exact file paths

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm feature docs and baseline test environment.

- [X] T001 Verify 009 spec/plan/research/data-model/contracts/quickstart align on defaults (`KINEMATIC`, mass `1`, restitution `0`), additive snapshot fields, `INVALID_COLLIDER_VALUE` for body validation, and unchanged engine/observation contracts in `specs/009-physics-response/`
- [X] T002 [P] Run baseline physics tests in Docker to capture pre-change state: `docker compose run --rm engine-tests node --test tests/unit/physics.test.js tests/unit/physics-math.test.js tests/unit/physics-validation.test.js tests/unit/physics-errors.test.js tests/unit/diagnostics-physics.test.js tests/integration/physics-engine.test.js tests/integration/physics-diagnostics.test.js tests/integration/physics-soak.test.js`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared contracts/types needed by all user stories.

**⚠️ CRITICAL**: Complete before user story work.

- [X] T003 Add `BodyType` frozen enum and response defaults/constants (data-model.md: `BodyType`, `Collider record.bodyType/mass/restitution` defaults) in `src/physics/config.js`
- [X] T004 [P] Export `BodyType` from `src/physics/index.js` (if present) and `src/index.js`; keep existing exports stable
- [X] T005 [P] Extend `tests/fakes/physics-fixtures.js` with deterministic body/response fixture helpers (owners, dynamic/static/kinematic collider options, expected impulse scenarios)
- [X] T006 Verify `src/errors/PhysicsError.js` can reuse existing 008 codes/shape for response validation failures; only edit if tests expose a gap. Add response field names/details plumbing in `src/physics/PhysicsValidation.js` while preserving existing 008 codes and behavior

**Checkpoint**: Foundation ready - user story implementation can begin.

---

## Phase 3: User Story 1 - Configure Physical Body Properties (Priority: P1) 🎯 MVP

**Goal**: Colliders support validated, frozen body type/mass/restitution metadata with backward-compatible defaults and atomic updates.

**Independent Test**: Register/update colliders with default/explicit body properties; invalid inputs reject atomically; snapshots expose additive frozen fields.

**FR coverage**: FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-015, FR-018.

### Tests for User Story 1

> **Write tests first; confirm they fail before implementation.**

- [X] T007 [P] [US1] Add body property default/registration/snapshot tests (FR-001, FR-002, FR-003, FR-004, FR-005, FR-015) in `tests/unit/physics.test.js`
- [X] T008 [P] [US1] Add body validation and `setBody` atomic rejection tests (FR-006, FR-018, SC-004) in `tests/unit/physics-validation.test.js` and `tests/unit/physics-errors.test.js`
- [X] T009 [P] [US1] Add diagnostics/operation coverage for `setBody` acceptance/rejection (FR-016, FR-018) in `tests/unit/diagnostics-physics.test.js`

### Implementation for User Story 1

- [X] T010 [US1] Implement body property validation/default normalization for register and `setBody` (FR-001..FR-006, FR-018; data-model.md: `Collider record.bodyType/mass/restitution`, validation rules) in `src/physics/PhysicsValidation.js`
- [X] T011 [US1] Add internal body fields, snapshot append order (`bodyType,mass,restitution`), and `setBody` operation (FR-001, FR-002, FR-015; data-model.md: `Collider record.bodyType/mass/restitution`, `ColliderSnapshot.bodyType/mass/restitution`) in `src/physics/PhysicsManager.js`
- [X] T012 [US1] Update diagnostics operation handling/cache invalidation for `setBody` (FR-016) in `src/physics/PhysicsManager.js` and `src/physics/PhysicsDiagnostics.js` as needed
- [X] T013 [US1] Update public exports/JSDoc as needed (FR-002) in `src/index.js` and `src/physics/config.js`

**Checkpoint**: US1 independently testable; 008 behavior preserved for omitted options.

---

## Phase 4: User Story 2 - Resolve Collisions Deterministically (Priority: P1)

**Goal**: Explicit fixed steps resolve dynamic collision response deterministically with impulse and positional correction.

**Independent Test**: Controlled fixtures produce documented velocities/positions for dynamic-dynamic/static/kinematic pairs; identical runs match; no non-finite commits.

**FR coverage**: FR-007, FR-008, FR-009, FR-010, FR-011, FR-012, FR-013, FR-018.

### Tests for User Story 2

- [X] T014 [P] [US2] Add response math tests (normals, penetration, impulse scalar, restitution min, separating pairs, fallback normals) (FR-008, FR-012) in `tests/unit/physics-math.test.js`
- [X] T015 [P] [US2] Add deterministic step response tests for dynamic/static/kinematic pairings (FR-007, FR-008, FR-009, FR-010, FR-012, SC-001) in `tests/unit/physics-response.test.js`
- [X] T016 [P] [US2] Add non-finite safety/atomicity and disabled/released participation exclusion tests (FR-011, FR-013, FR-018) in `tests/unit/physics-response.test.js` and `tests/unit/physics-errors.test.js`

### Implementation for User Story 2

- [X] T017 [US2] Implement pure response math helpers in `src/physics/PhysicsMath.js` (contact normal/penetration, impulse, positional correction, participation rules) (FR-008, FR-012; data-model.md: `Collider record.mass/restitution`, pair participation rules)
- [X] T018 [US2] Integrate response sequencing into `step()` in `src/physics/PhysicsManager.js` (body-aware integration, deterministic pair resolution, non-finite guard, cache updates) (FR-007, FR-008, FR-012, FR-013, FR-018)
- [X] T019 [US2] Ensure static/kinematic/disabled/released bodies never receive response mutation in `src/physics/PhysicsManager.js` (FR-009, FR-010, FR-011)

**Checkpoint**: US2 independently testable; deterministic response passes.

---

## Phase 5: User Story 3 - Observe Response Outcomes Without Callbacks (Priority: P2)

**Goal**: Collisions/diagnostics/snapshots remain frozen, observational, and compatible while exposing response outcomes through state reads.

**Independent Test**: Repeated reads return frozen equivalent data; observations keep 008 field order; earlier snapshots unchanged after later steps.

**FR coverage**: FR-014, FR-015, FR-016.

### Tests for User Story 3

- [X] T020 [P] [US3] Add observation compatibility tests (field order, entered/exited/current semantics, frozen results) (FR-014) in `tests/unit/physics.test.js` and `tests/integration/physics-diagnostics.test.js`
- [X] T021 [P] [US3] Add snapshot immutability/observational read tests including post-step response effects (FR-015, FR-016) in `tests/unit/physics.test.js`

### Implementation for User Story 3

- [X] T022 [US3] Verify/adjust observation cache behavior so response does not break 008 observation contract (FR-014, FR-016) in `src/physics/PhysicsManager.js` and `src/physics/PhysicsDiagnostics.js`
- [X] T023 [US3] Ensure snapshot/observation deep-freeze and no-callback/no-event delivery remain intact (FR-014, FR-015) in `src/physics/PhysicsManager.js`

**Checkpoint**: US3 independently testable; read-only observation contract preserved.

---

## Phase 6: User Story 4 - Preserve Lifecycle, Safety, and Diagnostics Contracts (Priority: P2)

**Goal**: Engine lifecycle, disposal/release, diagnostics readability, and engine.info remain unchanged.

**Independent Test**: Engine lifecycle integration tests pass with response-enabled colliders; disposal/invalid ops safe; no engine.info changes.

**FR coverage**: FR-016, FR-017, FR-018, FR-019, FR-020.

### Tests for User Story 4

- [X] T024 [P] [US4] Extend engine lifecycle/disposal integration tests for response colliders (FR-017, FR-019, SC-002, SC-006) in `tests/integration/physics-engine.test.js`
- [X] T025 [P] [US4] Extend diagnostics integration tests for `setBody`, rejection records, and post-disposal readability (FR-016, FR-017, FR-018) in `tests/integration/physics-diagnostics.test.js`
- [X] T026 [P] [US4] Extend soak tests for 1,000 colliders/1,000 steps with dynamic response and 10,000 observational reads (FR-012, FR-016, FR-020, SC-003, SC-005) in `tests/integration/physics-soak.test.js`

### Implementation for User Story 4

- [X] T027 [US4] Fix any lifecycle/disposal/diagnostics regressions discovered by tests (FR-016, FR-017, FR-018) in `src/physics/PhysicsManager.js`, `src/engine/Engine.js`, and `src/physics/PhysicsDiagnostics.js`
- [X] T028 [US4] Confirm no `engine.info` contract changes and keep physics optional behavior unchanged (FR-019, FR-020) in `src/engine/Engine.js` and `tests/integration/physics-engine.test.js`

**Checkpoint**: US4 independently testable; integration/safety contracts preserved.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Docs, demo, and full validation.

- [X] T029 [P] Update physics documentation with body types, response rules, `setBody`, and examples in `README.md` and relevant docs under `docs/` if present
- [X] T030 [P] Extend physics demo to showcase dynamic/static/kinematic response in `examples/physics-demo/main.js` and `examples/physics-demo/index.html`
- [X] T031 Run focused Docker test suites from quickstart and fix failures in `specs/009-physics-response/quickstart.md` (commands executed via Docker Compose; validates SC-001..SC-006 as applicable)
- [X] T032 Run full validation: `docker compose run --rm engine-tests npm test`, syntax checks for touched `src/tests/examples`, and demo smoke check; mark all tasks `[X]` when complete

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1**: No dependencies.
- **Phase 2**: Depends on Phase 1; blocks all user stories.
- **Phase 3 (US1)**: Depends on Phase 2; MVP foundation.
- **Phase 4 (US2)**: Depends on US1 data model/API; core response behavior.
- **Phase 5 (US3)**: Depends on US2 step behavior; observation compatibility verification.
- **Phase 6 (US4)**: Depends on US1-US3; integration/safety/soak hardening.
- **Phase 7**: Depends on all desired stories complete.

### User Story Dependencies

- **US1 (P1)**: Independent after foundation.
- **US2 (P1)**: Depends on US1 body metadata and validation.
- **US3 (P2)**: Depends on US2 response outcomes but focuses on observation contracts.
- **US4 (P2)**: Depends on US1-US3 for full regression confidence.

### Parallel Opportunities

- T004, T005 can run in parallel after T003.
- US1 tests T007-T009 can run in parallel.
- US2 tests T014-T016 can run in parallel.
- US3 tests T020-T021 can run in parallel.
- US4 tests T024-T026 can run in parallel.
- T029-T030 can run in parallel.

## Parallel Example: User Story 2

```bash
# Parallel test authoring:
Task: "T014 [US2] response math tests in tests/unit/physics-math.test.js"
Task: "T015 [US2] deterministic step response tests in tests/unit/physics-response.test.js"
Task: "T016 [US2] non-finite safety/atomicity tests in tests/unit/physics-response.test.js and tests/unit/physics-errors.test.js"
```

## Implementation Strategy

### MVP First (US1)

1. Complete Setup + Foundational.
2. Complete US1 tests-first, then implementation.
3. Validate US1 independently before response math.

### Incremental Delivery

1. US1: body properties/config/validation.
2. US2: deterministic response resolution.
3. US3: observation/diagnostic compatibility.
4. US4: engine/lifecycle/soak hardening.
5. Polish: docs/demo/full Docker validation.

## Notes

- All test/validation commands must use Docker Compose.
- Do not add runtime dependencies.
- Preserve 008 behavior by default (`KINEMATIC`, mass 1, restitution 0).
- Keep observation and diagnostics field order compatible; append additive snapshot fields only as documented.
- Mark every completed task `[X]`.