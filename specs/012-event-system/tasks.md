---
description: "Task list for event system feature implementation"
---

# Tasks: Event System

**Input**: Design documents from `/specs/012-event-system/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Write tests first, confirm they fail, then implement.

**Organization**: Tasks grouped by user story in priority order from spec.md.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Required in user story phases (US1-US3)
- Every task includes an exact file path

## Path Conventions

- Single project: `src/`, `tests/` at repository root
- Documentation: `specs/012-event-system/`

---

## Phase 1: Setup (Shared Infrastructure)

- [X] T001 Verify spec/plan/research/data-model/contracts/quickstart alignment on queue semantics, freeze behavior, lifecycle vocabulary, error codes, and `engine.info` stability in `specs/012-event-system/`
- [X] T002 [P] Run baseline targeted tests in Docker: `docker compose run --rm engine-tests node --test tests/unit/frame-handoff.test.js tests/integration/engine-loop.test.js`

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: Complete before user story work.

- [ ] T003 Create event enums/defaults (`EventManagerState`, lifecycle types, default capacity/stage) in `src/events/config.js`
- [ ] T004 [P] Create `EventError` and `EVENT_ERROR_CODES` per `contracts/errors.md` in `src/errors/EventError.js`
- [ ] T005 [P] Create frozen event/snapshot builders in `src/events/Event.js`
- [ ] T006 [P] Create bounded FIFO storage, overflow handling, and monotonic sequencing in `src/events/EventQueue.js`
- [ ] T007 [P] Create frozen diagnostics builder and deterministic event fakes in `src/events/EventManager.js` and `tests/fakes/event-fixtures.js`
- [ ] T008 Export foundational event API without breaking existing exports in `src/index.js`

**Checkpoint**: Foundation ready; user story implementation can begin.

---

## Phase 3: User Story 1 - Publish and Drain a Frozen Event Queue (Priority: P1) 🎯 MVP

**Goal**: Deterministic, bounded, frozen publication and consumption.

**Independent Test**: Publish/snapshot/drain cycle verifies order, freeze, bounds, and atomic rejection.

**FR coverage**: FR-001, FR-002, FR-003, FR-004, FR-005.

### Tests for User Story 1

> Write these tests first and confirm they fail before implementation.

- [ ] T009 [P] [US1] Add queue ordering, sequence, freeze, snapshot, and drain tests (FR-001, FR-002, FR-003) in `tests/unit/event.test.js`
- [X] T010 [P] [US1] Add validation, capacity/overflow, and atomicity tests (FR-004, FR-005) in `tests/unit/event-validation.test.js`
- [X] T011 [P] [US1] Add stable event error code/phase/field tests (FR-005, FR-007) in `tests/unit/event-errors.test.js`

### Implementation for User Story 1

- [X] T012 [US1] Implement validated `publish` with deep-freeze and monotonic sequence from `data-model.md` in `src/events/EventManager.js`
- [X] T013 [US1] Implement observational `snapshot`, `clear`, and `drain` with frozen array results in `src/events/EventManager.js`
- [X] T014 [US1] Record operation/failure diagnostics for publication and drain in `src/events/EventManager.js`
- [X] T015 [US1] Export `EventManager` and `EventManagerState` while keeping existing exports stable in `src/index.js`

**Checkpoint**: US1 independently testable with a deterministic queue.

---

## Phase 4: User Story 2 - Engine Lifecycle Publishes Frozen Events (Priority: P1)

**Goal**: Engine owns the manager and publishes frozen lifecycle events without changing `engine.info`.

**Independent Test**: Drive lifecycle transitions with a fake manager and assert event types, order, payloads, and unchanged `engine.info`.

**FR coverage**: FR-006, FR-008, FR-009, FR-010.

### Tests for User Story 2

> Write these tests first and confirm they fail before implementation.

- [X] T016 [P] [US2] Add attach/getter and lifecycle event ordering tests (FR-008) in `tests/integration/event-engine.test.js`
- [X] T017 [P] [US2] Add detached-manager and rejected-transition no-op tests (FR-010) in `tests/integration/event-engine.test.js`
- [X] T018 [P] [US2] Add `engine.info` contract equality and diagnostics exposure tests (FR-009) in `tests/integration/event-engine.test.js`

### Implementation for User Story 2

- [X] T019 [US2] Implement `attachEvent` once while `CREATED` and `engine.events` getter in `src/engine/Engine.js`
- [X] T020 [US2] Publish documented frozen lifecycle events in `src/engine/Engine.js` per `contracts/engine-integration.md`
- [X] T021 [US2] Map engine pause/stop/dispose to manager `suspend`/`suspend`/`dispose` without throwing on disposed managers in `src/engine/Engine.js`
- [X] T022 [US2] Keep `engine.info` unchanged and expose diagnostics only via `engine.events.diagnostics` in `src/engine/Engine.js`

**Checkpoint**: US2 independently testable; lifecycle publication works.

---

## Phase 5: User Story 3 - Diagnostics, Safety, and Public Surface (Priority: P2)

**Goal**: Frozen observational diagnostics, stable failures, terminal disposal, and public exports.

**Independent Test**: Soak reads, invalid lifecycle operations, and import checks.

**FR coverage**: FR-007, FR-011, FR-012, FR-013.

### Tests for User Story 3

> Write these tests first and confirm they fail before implementation.

- [X] T023 [P] [US3] Add diagnostics freeze/observational/read-after-dispose tests (FR-006, FR-013) in `tests/unit/diagnostics-event.test.js`
- [X] T024 [P] [US3] Add 10,000-read soak and no-mutation assertions (FR-011, SC-002) in `tests/integration/event-soak.test.js`
- [X] T025 [P] [US3] Add public export and zero-dependency import tests (FR-012) in `tests/unit/event-errors.test.js`

### Implementation for User Story 3

- [X] T026 [US3] Finalize diagnostics caching/invalidation in `src/events/EventManager.js`
- [X] T027 [US3] Harden disposal idempotence and post-disposal rejection in `src/events/EventManager.js`
- [X] T028 [US3] Ensure `EventError`, `EVENT_ERROR_CODES`, `EventManager`, and `EventManagerState` are exported in `src/index.js`

**Checkpoint**: US3 independently testable; diagnostics/safety contracts pass.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T029 [P] Document event system in `README.md` and add the ADR at `docs/adr/0012-event-system.md`
- [X] T030 Run full Docker validation, zero-runtime-dependency verification, and `npm run lint`: `docker compose run --rm engine-tests npm test`

---

## Dependencies & Execution Order

- Phase 2 blocks all user stories.
- US1 (P1) → MVP; US2 (P1) depends on US1; US3 (P2) depends on US1-US2.
- Tests must fail before implementation; story checkpoints gate progression.
- Parallel: T002, T004-T007; US1 tests T009-T011; US2 tests T016-T018; US3 tests T023-T025.

## Implementation Strategy

1. Setup + Foundational → foundation ready.
2. US1 → queue, freeze, bounds (MVP).
3. US2 → engine ownership and lifecycle events.
4. US3 → diagnostics, soak, public surface.
5. Polish → docs, ADR, full Docker validation.

## Notes

- All validation runs in Docker; no host Node/npm install.
- Do not modify `engine.info` or existing subsystem contracts.
- No callbacks, promises, observers, or runtime dependencies.
