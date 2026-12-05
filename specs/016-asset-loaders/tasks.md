---
description: "Task list for asset loaders feature implementation"
---

# Tasks: Asset Loaders

**Input**: Design documents from `/specs/016-asset-loaders/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Write tests first, confirm they fail, then implement.

**Organization**: Tasks grouped by user story in priority order from spec.md.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Required in user story phases (US1-US3)
- Every task includes an exact file path

## Path Conventions

- Source: `src/`, `tests/` at repository root
- Documentation: `specs/016-asset-loaders/`

---

## Phase 1: Setup (Shared Infrastructure)

- [ ] T001 Verify spec/plan/research/data-model/contracts/quickstart alignment on capability boundary, 007 preservation, cache/dependency rules, and error codes in `specs/016-asset-loaders/`
- [ ] T002 [P] Run baseline 007 asset tests in Docker: `docker compose run --rm engine-tests node --test tests/unit/asset.test.js tests/integration/asset-engine.test.js`

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: Complete before user story work.

- [ ] T003 Add loader kinds, 007 state constants, and cache defaults in `src/asset/config.js`
- [ ] T004 [P] Create `AssetError` and `ASSET_ERROR_CODES` per `contracts/errors.md` in `src/errors/AssetError.js`
- [ ] T005 [P] Create adapter registry and capability declarations in `src/asset/LoaderRegistry.js`
- [ ] T006 [P] Create cache entries, progress snapshot builder, and frozen diagnostics builder in `src/asset/AssetCache.js`, `src/asset/AssetProgress.js`, and `src/asset/AssetDiagnostics.js`
- [ ] T007 [P] Create fake capabilities and deterministic fixtures in `tests/fakes/asset-capabilities.js`
- [ ] T008 Additive public exports in `src/index.js`

**Checkpoint**: Foundation ready; user story implementation can begin.

---

## Phase 3: User Story 1 - Load Assets Through Injected Capabilities (Priority: P1) 🎯 MVP

**Goal**: Three loader kinds load through fakes while preserving 007 handles/states.

**Independent Test**: Load image, audio descriptor, and JSON with fake capabilities; assert states, payload retrieval, and missing capability rejection.

**FR coverage**: FR-001, FR-002, FR-003, FR-008.

### Tests for User Story 1

> Write these tests first and confirm they fail before implementation.

- [ ] T009 [P] [US1] Add image/audio/JSON loader success tests with fake capabilities (FR-001, FR-003) in `tests/unit/asset-loaders.test.js`
- [ ] T010 [P] [US1] Add missing loader/capability and failure mapping tests (FR-002, FR-008) in `tests/unit/asset-loaders.test.js`
- [ ] T011 [P] [US1] Add core no-DOM/no-network invariant tests (FR-002) in `tests/integration/asset-engine.test.js`

### Implementation for User Story 1

- [ ] T012 [US1] Implement image loader adapter in `src/asset/loaders/image.js`
- [ ] T013 [P] [US1] Implement audio descriptor loader adapter in `src/asset/loaders/audio-descriptor.js`
- [ ] T014 [P] [US1] Implement JSON loader adapter with parse error mapping in `src/asset/loaders/json.js`
- [ ] T015 [US1] Implement capability injection and load orchestration returning 007 handles in `src/asset/AssetLoaderManager.js`
- [ ] T016 [US1] Export loader manager and kinds while keeping 007 exports stable in `src/index.js`

**Checkpoint**: US1 independently testable; all three kinds load via fakes.

---

## Phase 4: User Story 2 - Caching, Progress, and Dependency Resolution (Priority: P1)

**Goal**: De-duplicated loads, frozen progress, atomic dependency resolution.

**Independent Test**: Duplicate requests, graph cycles/missing keys, deterministic dependency order, progress snapshots.

**FR coverage**: FR-004, FR-005, FR-006.

### Tests for User Story 2

> Write these tests first and confirm they fail before implementation.

- [ ] T017 [P] [US2] Add cache/in-flight de-duplication tests (FR-004) in `tests/unit/asset-loaders.test.js`
- [ ] T018 [P] [US2] Add frozen progress snapshot tests (FR-005) in `tests/unit/asset-loaders.test.js`
- [ ] T019 [P] [US2] Add dependency ordering, cycle, and missing-dependency tests (FR-006) in `tests/unit/asset-dependencies.test.js`

### Implementation for User Story 2

- [ ] T020 [US2] Implement loaded/in-flight cache keyed by trimmed non-empty strings in `src/asset/AssetCache.js`
- [ ] T021 [US2] Implement frozen progress snapshots with deterministic item ordering in `src/asset/AssetProgress.js`
- [ ] T022 [US2] Implement dependency registration and topological resolution with atomic rejection in `src/asset/DependencyGraph.js`
- [ ] T023 [US2] Wire cache/progress/dependencies into `load`/`unload` in `src/asset/AssetLoaderManager.js`

**Checkpoint**: US2 independently testable; caching and dependency contracts pass.

---

## Phase 5: User Story 3 - Diagnostics, Errors, and Compatibility (Priority: P2)

**Goal**: Stable diagnostics/errors, 007 compatibility, zero-dependency exports.

**Independent Test**: Failure diagnostics freeze, 007 suites unchanged, soak reads.

**FR coverage**: FR-007, FR-009, FR-010.

### Tests for User Story 3

> Write these tests first and confirm they fail before implementation.

- [ ] T024 [P] [US3] Add stable error code/phase/field and atomic rejection tests (FR-007) in `tests/unit/asset-errors.test.js`
- [ ] T025 [P] [US3] Add diagnostic freeze and 10,000-read soak tests (FR-007, FR-010) in `tests/integration/asset-soak.test.js`
- [ ] T026 [P] [US3] Add 007 compatibility and export tests (FR-003, FR-009) in `tests/integration/asset-engine.test.js`

### Implementation for User Story 3

- [ ] T027 [US3] Finalize diagnostics caching and failure records in `src/asset/AssetDiagnostics.js`
- [ ] T028 [US3] Harden disposal, foreign manager, and adapter replacement errors in `src/asset/AssetLoaderManager.js`
- [ ] T029 [US3] Verify `engine.info` unchanged and additive-only exports in `src/engine/Engine.js` and `src/index.js`

**Checkpoint**: US3 independently testable; diagnostics/compatibility contracts pass.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [ ] T030 [P] Update documentation in `README.md` and add ADR at `docs/adr/0016-asset-loaders.md`
- [ ] T031 Run full Docker validation, core DOM/network grep, and zero-runtime-dependency verification: `docker compose run --rm engine-tests npm test`

---

## Dependencies & Execution Order

- Phase 2 blocks all user stories.
- US1 (P1) → loader pipeline; US2 (P1) depends on US1; US3 (P2) depends on US1-US2.
- Tests must fail before implementation; checkpoints gate progression.
- Parallel: T002, T004-T007; US1 tests T009-T011; US1 adapters T012-T014; US2 tests T017-T019; US3 tests T024-T026.

## Implementation Strategy

1. Setup + Foundational → foundation ready.
2. US1 → three loader adapters via capabilities (MVP).
3. US2 → caching, progress, dependencies.
4. US3 → diagnostics, errors, 007 compatibility.
5. Polish → docs, ADR, full Docker validation.

## Notes

- All validation runs in Docker; no host Node/npm install.
- Core must never reference DOM/network APIs.
- 007 opaque handles and state machine remain unchanged.
