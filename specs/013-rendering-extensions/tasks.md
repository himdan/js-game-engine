---
description: "Task list for rendering extensions feature implementation"
---

# Tasks: Rendering Extensions

**Input**: Design documents from `/specs/013-rendering-extensions/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Write tests first, confirm they fail, then implement.

**Organization**: Tasks grouped by user story in priority order from spec.md.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Required in user story phases (US1-US3)
- Every task includes an exact file path

## Path Conventions

- Source: `src/`, `tests/` at repository root
- Documentation: `specs/013-rendering-extensions/`

---

## Phase 1: Setup (Shared Infrastructure)

- [ ] T001 Verify spec/plan/research/data-model/contracts/quickstart alignment on transform defaults, sprite frame validation, 010 compatibility, and Docker-only validation in `specs/013-rendering-extensions/`
- [ ] T002 [P] Run baseline 010 render tests in Docker: `docker compose run --rm engine-tests node --test tests/unit/render.test.js tests/unit/render-validation.test.js tests/unit/render-math.test.js tests/integration/render-engine.test.js`

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: Complete before user story work.

- [ ] T003 Add `RenderableType.SPRITE` and extended field defaults in `src/render/config.js`
- [ ] T004 [P] Add extended validation helpers and error codes per `contracts/errors.md` in `src/render/RenderValidation.js` and `src/errors/RenderError.js`
- [ ] T005 [P] Extend frozen snapshot builders with `opacity`, `scaleX`, `scaleY`, `rotation`, and sprite frame fields in `src/render/Renderable.js`
- [ ] T006 [P] Extend fake renderer/capture fixtures for extended command fields in `tests/fakes/render-fixtures.js`
- [ ] T007 Additive public export updates in `src/index.js`

**Checkpoint**: Foundation ready; user story implementation can begin.

---

## Phase 3: User Story 1 - Extended Visual Properties (Priority: P1) 🎯 MVP

**Goal**: Opacity, scale, rotation on existing renderables with 010 defaults preserved.

**Independent Test**: Validate boundaries, snapshot fields, transform command capture, and unchanged ordering/eligibility.

**FR coverage**: FR-001, FR-002, FR-006, FR-007.

### Tests for User Story 1

> Write these tests first and confirm they fail before implementation.

- [ ] T008 [P] [US1] Add extended field default, boundary, and invalid-value tests (FR-001, FR-002) in `tests/unit/render-validation.test.js`
- [ ] T009 [P] [US1] Add snapshot freeze and 010-definition stability tests (FR-006) in `tests/unit/render.test.js`
- [ ] T010 [P] [US1] Add transform command and ordering/no-culling tests (FR-005, FR-006) in `tests/unit/render-math.test.js`
- [ ] T011 [P] [US1] Add extended field error code/field tests (FR-002) in `tests/unit/render-errors.test.js`

### Implementation for User Story 1

- [ ] T012 [US1] Accept and validate extended fields in registration and patch paths in `src/render/RenderManager.js`
- [ ] T013 [US1] Include extended fields in frozen snapshots and patch results in `src/render/Renderable.js`
- [ ] T014 [US1] Propagate transform metadata into frame plans and draw commands in `src/render/RenderMath.js` and `src/render/RenderManager.js`
- [ ] T015 [US1] Apply alpha/scale/rotation per primitive in `src/renderer/Canvas2DRenderer.js` and document command shape in `src/renderer/Renderer.js`

**Checkpoint**: US1 independently testable; existing renderables keep 010 behavior.

---

## Phase 4: User Story 2 - SPRITE with Frame Sub-rectangle (Priority: P1)

**Goal**: New SPRITE type with validated frame fields and deterministic backend draw.

**Independent Test**: Register valid/invalid SPRITE definitions, confirm skip diagnostics for unavailable sources, and assert sprite draw command fields.

**FR coverage**: FR-003, FR-004, FR-005.

### Tests for User Story 2

> Write these tests first and confirm they fail before implementation.

- [ ] T016 [P] [US2] Add SPRITE validation and invalid frame tests (FR-003) in `tests/unit/render-validation.test.js`
- [ ] T017 [P] [US2] Add SPRITE snapshot and patch tests (FR-003, FR-004, FR-010) in `tests/unit/render.test.js`
- [ ] T018 [P] [US2] Add sprite draw command and source-skip tests (FR-003, FR-005) in `tests/integration/render-engine.test.js`

### Implementation for User Story 2

- [ ] T019 [US2] Implement SPRITE definition validation and snapshot fields in `src/render/RenderValidation.js` and `src/render/Renderable.js`
- [ ] T020 [US2] Implement `drawSprite` command construction and frame plan eligibility in `src/render/RenderManager.js`
- [ ] T021 [US2] Implement sprite frame drawing and state restoration in `src/renderer/Canvas2DRenderer.js`
- [ ] T022 [US2] Record unavailable sprite source as `skippedLastFrame` per 010 contract in `src/render/RenderManager.js`

**Checkpoint**: US2 independently testable; SPRITE integrates with existing ordering and camera rules.

---

## Phase 5: User Story 3 - Compatibility, Diagnostics, and Public Surface (Priority: P2)

**Goal**: Verify additive compatibility and stable public exports/diagnostics.

**Independent Test**: Run 010 suites unchanged, verify additive exports and observational diagnostics.

**FR coverage**: FR-008, FR-009.

### Tests for User Story 3

> Write these tests first and confirm they fail before implementation.

- [ ] T023 [P] [US3] Add 010-compatibility regression tests (FR-006) in `tests/integration/render-engine.test.js`
- [ ] T024 [P] [US3] Add public export and zero-dependency import tests (FR-008, FR-009) in `tests/unit/render.test.js`
- [ ] T025 [P] [US3] Add repeated diagnostics freeze/no-mutation tests (FR-007) in `tests/unit/diagnostics-render.test.js`

### Implementation for User Story 3

- [ ] T026 [US3] Harden error paths and ensure no diagnostic field expansion beyond documented surfaces in `src/render/RenderManager.js`
- [ ] T027 [US3] Export `SPRITE` and new documented helpers without removing existing exports in `src/index.js`

**Checkpoint**: US3 independently testable; compatibility contracts pass.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [ ] T028 [P] Update extension documentation and demo notes in `README.md`; add ADR at `docs/adr/0013-rendering-extensions.md`
- [ ] T029 Run full Docker validation and zero-runtime-dependency verification: `docker compose run --rm engine-tests npm test`

---

## Dependencies & Execution Order

- Phase 2 blocks all user stories.
- US1 (P1) → extended properties; US2 (P1) depends on US1 command fields; US3 (P2) depends on US1-US2.
- Tests must fail before implementation; checkpoints gate progression.
- Parallel: T002, T004-T006; US1 tests T008-T011; US2 tests T016-T018; US3 tests T023-T025.

## Implementation Strategy

1. Setup + Foundational → foundation ready.
2. US1 → extended visual properties (MVP).
3. US2 → SPRITE type and frame draw.
4. US3 → compatibility and public surface.
5. Polish → docs, ADR, full Docker validation.

## Notes

- All validation runs in Docker; no host Node/npm install.
- Keep 010 contracts and `engine.info` unchanged.
- No viewport culling or animation state in this increment.
