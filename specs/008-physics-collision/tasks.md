# Tasks: Physics and Collision

**Input**: Design documents from `/specs/008-physics-collision/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Test tasks are included because FR-013/FR-033/FR-036 require deterministic, dependency-free verification without browser, wall-clock, rendering or network, success criteria require measurable verification, and `contracts/testability.md` defines required fixtures and scenarios. Tests are written first and must fail before implementation.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Single project**: `src/`, `tests/` at repository root
- Physics code lives in `src/physics/`; error code in `src/errors/PhysicsError.js`
- Tests live in `tests/unit/` and `tests/integration/`; fakes in `tests/fakes/`
- Browser demo lives in `examples/physics-demo/`

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create the module layout and verify the Docker-only environment without adding dependencies.

- [X] T001 Create `src/physics/config.js` with frozen `ColliderState` (`ENABLED`, `DISABLED`) and `PhysicsManagerState` (`DETACHED`, `ACTIVE`, `SUSPENDED`, `DISPOSED`) per `data-model.md` enumerations and R-004.
- [X] T002 [P] Verify `compose.yaml`, `package.json` and `scripts/serve.js` support the unchanged Docker-only test and demo commands from `quickstart.md`, with `"dependencies": {}` and no new installation step.
- [X] T003 [P] Verify `src/index.js` needs no Setup change and leave existing exports untouched; public physics exports are added in T010 per `contracts/engine-integration.md`.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Build shared error, handle, validation, math, diagnostics, fake and manager skeleton primitives that every user story needs.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T004 Implement `src/errors/PhysicsError.js` with `PHYSICS_ERROR_CODES` from `contracts/errors.md`, extending `src/errors/EngineError.js` and carrying frozen `field` and `details` per R-006.
- [X] T005 [P] Implement the frozen `Collider` handle in `src/physics/Collider.js`, honoring `data-model.md` `ColliderHandle.id`, `ColliderHandle.name` and hidden `ColliderHandle.owner` via private `WeakMap`; expose only `id` and `name` per R-005.
- [X] T006 [P] Implement pure validation, target-resolution and snapshot helpers in `src/physics/PhysicsValidation.js`, honoring `data-model.md` `Collider record`, `ColliderSnapshot`, `Normalized shapes`, `FailureRecord` and `OperationRecord` field rules; validate names, owners, shapes, options, targets, steps and finite numeric values without touching manager state per R-006 and R-013.
- [X] T007 [P] Implement pure overlap predicates and pair ordering in `src/physics/PhysicsMath.js`, covering `data-model.md` `CollisionPair` and `CollisionObservation` rules and strict overlap from `contracts/collision-math.md` for rectangle-rectangle, circle-circle and rectangle-circle pairs per R-008.
- [X] T008 [P] Implement frozen diagnostics snapshot builders in `src/physics/PhysicsDiagnostics.js`, honoring `data-model.md` `OperationRecord`, `FailureRecord` and `PhysicsDiagnosticsSnapshot` exact field orders per `contracts/diagnostics.md` and R-010.
- [X] T009 [P] Implement deterministic test fixtures in `tests/fakes/physics-fixtures.js` providing opaque owners, shape fixtures, foreign/unknown/released/malformed targets and observation recording helpers defined in `contracts/testability.md`; do not import physics core internals.
- [X] T010 Create a minimal `src/physics/PhysicsManager.js` skeleton with `DETACHED` state, empty ordered registry, name index, retired identity map, step count, operation/failure records and caches per R-002, R-009 and R-010; export `Collider`, `PhysicsManager`, `ColliderState`, `PhysicsManagerState`, `PhysicsDiagnostics`, `PhysicsError`, `PHYSICS_ERROR_CODES` from `src/index.js` per `contracts/engine-integration.md`, keeping all feature 001–007 tests passing.

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Register and Inspect Colliders (Priority: P1) 🎯 MVP

**Goal**: A developer can register rectangle and circle colliders, receive stable identities and defaults, and read immutable snapshots without exposing internal records.

**Independent Test**: Register several colliders, read them repeatedly, verify distinct identities in registration order and stable frozen descriptions, then reject duplicate, blank, malformed and foreign targets without changing any record.

### Tests for User Story 1

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T011 [P] [US1] Write `tests/unit/physics.test.js` covering registration, distinct manager-scoped monotonic identities, enabled/zero-velocity defaults, rectangle/circle shape normalization, opaque owner pass-through, frozen `ColliderSnapshot` field order, repeated-read equivalence, duplicate active names, invalid name/owner/shape/options, unknown/foreign targets and manager isolation, citing `data-model.md` `Collider record`, `ColliderHandle`, `Normalized shapes`, `ColliderSnapshot` and `contracts/physics-api.md`; confirm failure before T012.
- [X] T012 [P] [US1] Write `tests/unit/physics-validation.test.js` covering name trimming, owner emptiness rules, shape validation, option finiteness, target resolution for handles/integers and malformed/foreign/unknown/released/destroyed targets, citing `data-model.md` validation rules and `contracts/errors.md`; confirm failure before T013.

### Implementation for User Story 1

- [X] T013 [US1] Implement `register(name, owner, shape, options = {})` in `src/physics/PhysicsManager.js`, assigning monotonic `id`, storing trimmed name, opaque owner, normalized frozen shape, center pose, velocities, enabled state, released flag and frozen handle per `data-model.md` `Collider record` and R-002/R-005; reject invalid inputs and duplicate active names atomically.
- [X] T014 [US1] Implement `colliderIds`, `hasCollider(target)` and `getState(target)` in `src/physics/PhysicsManager.js`, resolving targets through `PhysicsValidation`, returning frozen `ColliderSnapshot` with exact field order `id, name, owner, shape, x, y, velocityX, velocityY, enabled`, keeping reads observational and recording only rejected `getState` attempts per FR-006, FR-007, FR-032 and R-010.

**Checkpoint**: User Story 1 is fully functional and testable independently.

---

## Phase 4: User Story 2 - Advance Motion by Explicit Fixed Steps (Priority: P1)

**Goal**: A developer can advance enabled colliders by explicit positive fixed steps with deterministic linear integration and no wall-clock coupling.

**Independent Test**: Register colliders with known poses and velocities, advance fixed steps, verify exact final poses, unchanged earlier snapshots, identical results from repeated sequences, and atomic rejection of invalid steps.

### Tests for User Story 2

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T015 [P] [US2] Extend `tests/unit/physics.test.js` with fixed-step integration, disabled-collider exclusion, suspended-manager stepping, unchanged earlier snapshots, deterministic repeated sequences, and invalid/missing/zero/negative/non-finite/non-numeric `delta` rejection with atomicity, citing `data-model.md` step sequence, `ColliderSnapshot` and FR-011–FR-015; confirm failure before T017.
- [X] T016 [P] [US2] Write `tests/unit/physics-lifecycle.test.js` covering manager state transitions `attach/suspend/resume/dispose`, idempotent no-ops, invalid transitions, disposed mutation rejection, and lifecycle transitions leaving collider values unchanged, citing `data-model.md` manager state transition table and R-004; confirm failure before T018.

### Implementation for User Story 2

- [X] T017 [US2] Implement explicit mutators `setPose`, `setVelocity`, `setShape` and `setEnabled` in `src/physics/PhysicsManager.js`, validating finite numeric values and target ownership, applying only to the targeted active collider, invalidating observation cache, and recording successful operations per FR-010, R-006 and R-009.
- [X] T018 [US2] Implement `step(delta)`, `attach()`, `suspend()`, `resume()` and lifecycle recording in `src/physics/PhysicsManager.js`, enforcing `INVALID_STEP`, linear integration `x += velocityX*delta; y += velocityY*delta` for enabled colliders only, incrementing `stepCount`, preserving suspended availability, and making effective lifecycle transitions no-change to collider values per FR-011–FR-015, FR-023, FR-024 and R-007.

**Checkpoint**: User Stories 1–2 work independently.

---

## Phase 5: User Story 3 - Observe Collisions and Transitions (Priority: P1)

**Goal**: A developer can read frozen current/entered/exited collision pairs after explicit steps, with deterministic ordering and strict overlap rules.

**Independent Test**: Register non-overlapping and overlapping rectangle/circle fixtures, advance steps, and verify exact current pairs and entry/exit transitions in identity order, including disabled and released colliders being excluded.

### Tests for User Story 3

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T019 [P] [US3] Write `tests/unit/physics-math.test.js` covering rectangle-rectangle, circle-circle and rectangle-circle strict overlaps, edge/tangent non-overlap, self-pair exclusion, ascending pair ordering and mixed-shape symmetry, citing `contracts/collision-math.md` and R-008; confirm failure before T021.
- [X] T020 [P] [US3] Extend `tests/unit/physics.test.js` with `collisions()` observation field order, current/entered/exited behavior across steps, empty transitions before first step, disabled/released exclusion, repeated-read cache identity, mutation cache invalidation without synthetic transitions, and earlier observation immutability, citing `data-model.md` `CollisionPair`, `CollisionObservation`, FR-016–FR-022 and R-009; confirm failure before T021.

### Implementation for User Story 3

- [X] T021 [US3] Implement collision observation computation and cache in `src/physics/PhysicsManager.js` using `src/physics/PhysicsMath.js`, producing frozen `CollisionObservation` with exact field order `step, currentPairs, enteredPairs, exitedPairs, currentCount, enteredCount, exitedCount`, computing entered/exited only from pre-step/post-step enabled sets, filtering transitions to still-active enabled pairs at observation build time, and returning the same cached object when unchanged per FR-016–FR-022 and R-009.
- [X] T022 [US3] Integrate `step(delta)` with pre/post collision set capture and observation replacement in `src/physics/PhysicsManager.js`, ensuring invalid steps leave observation and stepCount unchanged, successful steps record one operation, and reads/collisions do not append operations per `contracts/collision-math.md` and R-007.

**Checkpoint**: User Stories 1–3 work independently.

---

## Phase 6: User Story 4 - Release and Dispose Cleanly (Priority: P2)

**Goal**: A developer can release colliders and dispose managers without stale updates reviving retired records, while diagnostics remain readable.

**Independent Test**: Move and settle a collider, release it, deliver late updates, dispose the manager with mixed records, and verify retired identities, ignored or rejected late work, readable diagnostics and no extra work on repeated disposal.

### Tests for User Story 4

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T023 [P] [US4] Extend `tests/unit/physics.test.js` with release from enabled/disabled states, retired identity/name behavior, late target rejection, no pair participation after release, disposal with mixed active/disabled/released records, post-disposal read behavior, repeated dispose idempotency and fresh-manager registration, citing `data-model.md` collider retirement, FR-025–FR-027 and R-012; confirm failure before T024.

### Implementation for User Story 4

- [X] T024 [US4] Implement `release(target)` in `src/physics/PhysicsManager.js`, removing the record from active registry/name index, setting `released=true`, clearing dynamic fields to `x=0,y=0,velocityX=0,velocityY=0,state=DISABLED`, retiring identity, invalidating caches, and rejecting later target use with `COLLIDER_RELEASED` per FR-025, FR-026 and R-012.
- [X] T025 [US4] Implement `dispose()` in `src/physics/PhysicsManager.js`, destroying active records, clearing registries and name mappings, marking manager `DISPOSED` terminal, leaving diagnostics readable, making repeated disposal a no-op with no extra operation, and rejecting later mutations with `MANAGER_DISPOSED` while target reads resolve to `COLLIDER_DESTROYED` where specified per FR-027 and `contracts/errors.md`.

**Checkpoint**: User Stories 1–4 work independently.

---

## Phase 7: User Story 5 - Integrate With Engine Lifecycle Without Coupling (Priority: P2)

**Goal**: An attached physics manager follows engine lifecycle transitions without changing collider data, remains usable while suspended, and is disposed once in the documented order.

**Independent Test**: Attach a manager while the engine is created, cycle through lifecycle and visibility transitions, verify equivalent collider snapshots and readable state while paused, then dispose the engine and verify exactly one physics disposal in the documented order.

### Tests for User Story 5

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T026 [P] [US5] Write `tests/integration/physics-engine.test.js` verifying `attachPhysics()` once while created, read-only `engine.physics`, initialize/start/pause/resume/stop/hidden-visible mapping, 100 cycles with unchanged `ColliderSnapshot` values, explicit step/read/update availability while suspended, no `engine.info` change, and disposal order scenes → entities → transforms → cameras → assets → physics → renderer → input, citing `contracts/engine-integration.md` and FR-033–FR-036; confirm failure before T027.

### Implementation for User Story 5

- [X] T027 [US5] Add `attachPhysics(manager)`, read-only `physics` getter, `PhysicsManagerState` import, lifecycle/visibility mapping and disposal in `src/engine/Engine.js`, preserving single-created attachment, no game-loop hook and unchanged `engine.info` per FR-033–FR-036 and R-011.
- [X] T028 [US5] Ensure `src/physics/PhysicsManager.js` lifecycle methods are engine-compatible and idempotent as specified, recording operations only on effective transitions and never mutating collider records during lifecycle mapping per `data-model.md` manager state transition table.

**Checkpoint**: User Stories 1–5 work independently.

---

## Phase 8: User Story 6 - Observe Bounded Diagnostics and Stable Errors (Priority: P3)

**Goal**: A developer can inspect frozen diagnostics and stable errors without mutation, and all rejections are atomic and observable.

**Independent Test**: Register, step, settle, release and reject operations, read diagnostics after each change, verify exact ordered fields and deep freezing, verify repeated reads do not append operations, and confirm diagnostics remain readable after disposal.

### Tests for User Story 6

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T029 [P] [US6] Write `tests/unit/physics-errors.test.js` covering every `PHYSICS_ERROR_CODES` case, exact `phase`/`field`, frozen `details`, atomic rejection behavior, getState rejection recording, and no collision-cache invalidation on rejection, citing `contracts/errors.md`, `data-model.md` `FailureRecord`/`OperationRecord` and FR-028/FR-029; confirm failure before T031.
- [X] T030 [P] [US6] Write `tests/unit/diagnostics-physics.test.js` and `tests/integration/physics-diagnostics.test.js` covering exact snapshot field order, frozen nested records, cache identity until observable change, rejection visibility after later successes, post-disposal readability, and no operation appended by diagnostics/collision reads, citing `contracts/diagnostics.md`, `data-model.md` `PhysicsDiagnosticsSnapshot` and FR-030–FR-032; confirm failure before T031.

### Implementation for User Story 6

- [X] T031 [US6] Complete rejection and diagnostics recording in `src/physics/PhysicsManager.js` and `src/physics/PhysicsDiagnostics.js`, ensuring `OperationRecord`/`FailureRecord`/`PhysicsDiagnosticsSnapshot` exact field orders, deep freezing, cache invalidation only on observable change, rejection recording for mutating ops and rejected `getState`, and retained `lastFailure` after later successes per R-010 and FR-028–FR-032.
- [X] T032 [US6] Cross-check constrained-field coverage in `src/physics/PhysicsManager.js`, `src/physics/PhysicsValidation.js`, `src/physics/PhysicsMath.js`, `src/physics/PhysicsDiagnostics.js`, `src/errors/PhysicsError.js` and `src/engine/Engine.js`, explicitly covering `data-model.md` `Collider record`, `ColliderHandle`, `ColliderSnapshot`, `CollisionPair`, `CollisionObservation`, `OperationRecord`, `FailureRecord`, `PhysicsDiagnosticsSnapshot` and engine attachment/disposal rules; confirm reads do not mutate state and `engine.info` is unchanged.

**Checkpoint**: All user stories are independently functional.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Demonstration, documentation, performance evidence and final validation.

- [X] T033 [P] Create `examples/physics-demo/index.html` and `examples/physics-demo/main.js` using only the public API from `contracts/physics-api.md`, showing registration, explicit fixed steps, collision observations, release/dispose, lifecycle state and live diagnostics; simulation must not depend on renderer/input/asset/network/wall-clock sources.
- [X] T034 [P] Document physics setup, shapes, fixed-step motion, collision observation, release/disposal, lifecycle, errors, diagnostics and Docker validation commands in `README.md` using `quickstart.md` and `contracts/` as reference.
- [X] T035 [P] Implement `tests/integration/physics-soak.test.js` with 1,000 colliders, 1,000 steps, 10,000 collider/collision/diagnostics reads and 100 lifecycle cycles, asserting correct final poses/pairs/transitions, unchanged earlier snapshots, ignored late updates, exact diagnostics field order, deep freezing and mean read handoff below 0.167 ms measured with `node:perf_hooks` in tests only per `contracts/testability.md`.
- [X] T036 Audit `src/physics/`, `src/errors/PhysicsError.js`, `src/engine/Engine.js` and `src/index.js` to confirm zero runtime dependencies and no physics imports from renderer, scene, input, asset, DOM, network or browser modules; confirm no game-loop hook and unchanged `engine.info` per FR-033–FR-038 and SC-010.
- [X] T037 Run full validation from `quickstart.md`: `docker compose run --rm engine-tests npm test`, focused physics suites, syntax checks across `src`, `tests` and `examples`, and HTTP check for `examples/physics-demo/` through `scripts/serve.js`; mark all tasks `[X]` after passing.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately.
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories.
- **User Stories (Phases 3–8)**: Implement in priority order; each story has independent test criteria and reuses shared primitives.
- **Polish (Phase 9)**: Depends on all desired user stories being complete.

### User Story Dependencies

- **US1 (P1)**: After Foundational — no story dependency.
- **US2 (P1)**: After US1 registration/snapshot primitives.
- **US3 (P1)**: After US2 step/mutation primitives.
- **US4 (P2)**: After US3 observation and US2 mutators.
- **US5 (P2)**: After US1 and lifecycle primitives from US2/Foundational; touches `Engine.js`.
- **US6 (P3)**: After US3/US4; diagnostics/error assertions need rejections, steps, release and disposal.

### Parallel Opportunities

- T002, T003 can run in parallel.
- T005–T009 can run in parallel after T004; T010 follows once primitives exist.
- T011/T012, T015/T016, T019/T020, T029/T030 are parallel test-writing pairs.
- T033, T034, T035 can run in parallel during Polish.
- Stories that edit `src/physics/PhysicsManager.js`, `src/engine/Engine.js` or `src/index.js` should be coordinated.

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup.
2. Complete Phase 2: Foundational.
3. Complete Phase 3: User Story 1.
4. **STOP and VALIDATE**: Run `tests/unit/physics.test.js` and `tests/unit/physics-validation.test.js`.

### Incremental Delivery

1. Setup + Foundational.
2. US1 registration/snapshots.
3. US2 fixed-step motion and lifecycle primitives.
4. US3 collision observations.
5. US4 release/disposal safety.
6. US5 engine integration.
7. US6 diagnostics/errors hardening.
8. Polish: demo, README, soak, audits, full validation.
