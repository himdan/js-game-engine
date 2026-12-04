---
description: "Task list for rendering feature implementation"
---

# Tasks: Rendering

**Input**: Design documents from `/specs/010-rendering/`  
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required by spec/constitution. Write tests first, confirm they fail, then implement.

**Organization**: Tasks grouped by user story in priority order from spec.md.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Required only in user story phases (US1-US4)
- Every task includes an exact file path

## Path Conventions

- Single project: `src/`, `tests/`, `examples/` at repository root
- Documentation: `specs/010-rendering/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm refined design alignment and capture a valid baseline.

- [X] T001 Verify spec/plan/research/data-model/contracts/quickstart and `docs/adr/0010-rendering-architecture.md` align on atomic rejection, draw eligibility without culling, image source shapes, resize validation, duplicate names, patch semantics, camera projection reuse, ADR governance, and Docker-only validation in `specs/010-rendering/` and `docs/adr/0010-rendering-architecture.md`
- [X] T002 [P] Run baseline targeted tests in Docker to capture pre-change state: `docker compose run --rm engine-tests node --test tests/unit/frame-handoff.test.js tests/integration/engine-loop.test.js tests/integration/scene-frame.test.js`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared render contracts and scaffolding required by every user story.

**⚠️ CRITICAL**: Complete before user story work.

- [X] T003 Create render enums and style defaults for data-model.md: `Renderable.fill`, `Renderable.stroke`, `Renderable.lineWidth`, `Renderable.font`, `Renderable.color`, `Renderable.align`, `Renderable.baseline`, and `Renderable.maxWidth`, plus `RenderManagerState`, `RenderSpace`, and `RenderableType`, in `src/render/config.js`
- [X] T004 [P] Create `RenderError` and `RENDER_ERROR_CODES` from data-model.md: `RENDER_ERROR_CODES` and contracts/errors.md in `src/errors/RenderError.js`
- [X] T005 [P] Create validation/target/source scaffolding for data-model.md: `Renderable.id`, `Renderable.name`, `Renderable.owner`, `Renderable.type`, `Renderable.space`, `Renderable.layer`, `Renderable.zIndex`, `Renderable.visible`, `Renderable.x`, `Renderable.y`, `Renderable.width`, `Renderable.height`, `Renderable.radius`, `Renderable.text`, `Renderable.source`, `Renderable.fill`, `Renderable.stroke`, `Renderable.lineWidth`, `Renderable.font`, `Renderable.color`, `Renderable.align`, `Renderable.baseline`, `Renderable.maxWidth`, `ImageSource`, and validation rules in `src/render/RenderValidation.js`
- [X] T006 [P] Create diagnostics snapshot builder for data-model.md: `RenderDiagnosticsSnapshot.state`, `RenderDiagnosticsSnapshot.renderableCount`, `RenderDiagnosticsSnapshot.renderableIds`, `RenderDiagnosticsSnapshot.drawnLastFrame`, `RenderDiagnosticsSnapshot.skippedLastFrame`, `RenderDiagnosticsSnapshot.lastOperation`, and `RenderDiagnosticsSnapshot.lastFailure` in `src/render/RenderDiagnostics.js`
- [X] T007 [P] Extend deterministic render fixtures and fake renderer capture helpers in `tests/fakes/render-fixtures.js`
- [X] T008 Export foundational render types and errors while keeping existing exports stable in `src/index.js`

**Checkpoint**: Foundation ready; user story implementation can begin.

---

## Phase 3: User Story 1 - Render Frame Through Backend Abstraction (Priority: P1) 🎯 MVP

**Goal**: Engine renders frames through backend abstraction with deterministic order, valid resize behavior, and lifecycle-safe renderer behavior.

**Independent Test**: Fake renderer captures begin/draw/end order, valid resize, invalid resize rejection, and disposal behavior; engine integration confirms scene/render-hook ordering.

**FR coverage (baseline)**: FR-001, FR-002, FR-003, FR-010, FR-012, FR-013, FR-015, FR-020.

### Tests for User Story 1

> Write these tests first and confirm they fail before implementation.

- [X] T009 [P] [US1] Add renderer/backend baseline contract tests for frame order, valid resize, invalid resize, and disposal (FR-002, FR-003, FR-013, FR-020; baseline scope, hardening in US4) in `tests/unit/render.test.js`
- [X] T010 [P] [US1] Add engine integration tests for render phase order with scene render and render hook (FR-003, FR-012, FR-015) in `tests/integration/render-engine.test.js`
- [X] T011 [P] [US1] Add render lifecycle/diagnostics baseline tests for attach/suspend/resume/dispose behavior (FR-010, FR-012) in `tests/unit/diagnostics-render.test.js`

### Implementation for User Story 1

- [X] T012 [US1] Implement `RenderManager` lifecycle skeleton using data-model.md: `RenderDiagnosticsSnapshot.state` and `RenderManagerState` in `src/render/RenderManager.js`
- [X] T013 [US1] Extend backend primitives `drawRectangle`, `drawCircle`, `drawImage`, and `drawText` while preserving existing methods per contracts/rendering-api.md in `src/renderer/Renderer.js` and `src/renderer/Canvas2DRenderer.js`
- [X] T014 [US1] Wire engine attach/getter/lifecycle mapping for render manager per contracts/engine-integration.md in `src/engine/Engine.js`
- [X] T015 [US1] Wire deterministic frame sequencing to call render manager between scene render and engine render hook per contracts/engine-integration.md in `src/engine/GameLoop.js`
- [X] T016 [US1] Implement finite-positive resize validation with `INVALID_RESIZE_VALUE` per contracts/engine-integration.md in `src/engine/Engine.js` and `src/renderer/Canvas2DRenderer.js`
- [X] T017 [US1] Export `RenderManager` and lifecycle enums while keeping existing exports stable in `src/index.js`

**Checkpoint**: US1 independently testable with a deterministic frame pipeline.

---

## Phase 4: User Story 2 - Submit and Order Renderables (Priority: P1)

**Goal**: Developers can register, update, inspect, release, and deterministically draw renderables with atomic validation, unique names, defined patch semantics, and explicit eligibility.

**Independent Test**: Register renderables, apply updates, verify deterministic draw order, visibility/eligibility skipping, duplicate-name rejection, image-source rejection, and atomic failure behavior.

**FR coverage**: FR-004, FR-005, FR-006, FR-009, FR-011, FR-016, FR-017, FR-018, FR-019.

### Tests for User Story 2

> Write these tests first and confirm they fail before implementation.

- [X] T018 [P] [US2] Add renderable registration, duplicate-name, patch, and source-shape rejection tests (FR-004, FR-009, FR-017, FR-018, FR-019) in `tests/unit/render-validation.test.js`
- [X] T019 [P] [US2] Add deterministic ordering and eligibility/no-culling tests for layer/zIndex/stable tie-breaks (FR-005, FR-016) in `tests/unit/render-math.test.js`
- [X] T020 [P] [US2] Add renderable submission/update/release snapshot and primitive draw tests (FR-004, FR-006, FR-011) in `tests/unit/render.test.js`
- [X] T021 [P] [US2] Add render error code/field/phase tests for invalid definitions, patches, names, targets, and sources (FR-009, FR-013) in `tests/unit/render-errors.test.js`

### Implementation for User Story 2

- [X] T022 [US2] Implement renderable record and frozen snapshot helpers for data-model.md: `Renderable.id`, `Renderable.name`, `Renderable.owner`, `Renderable.type`, `Renderable.space`, `Renderable.layer`, `Renderable.zIndex`, `Renderable.visible`, `Renderable.x`, `Renderable.y`, `Renderable.width`, `Renderable.height`, `Renderable.radius`, `Renderable.text`, `Renderable.source`, `Renderable.fill`, `Renderable.stroke`, `Renderable.lineWidth`, `Renderable.font`, `Renderable.color`, `Renderable.align`, `Renderable.baseline`, `Renderable.maxWidth`, `RenderableSnapshot.id`, `RenderableSnapshot.name`, `RenderableSnapshot.owner`, `RenderableSnapshot.type`, `RenderableSnapshot.space`, `RenderableSnapshot.layer`, `RenderableSnapshot.zIndex`, `RenderableSnapshot.visible`, `RenderableSnapshot.x`, `RenderableSnapshot.y`, `RenderableSnapshot.width`, `RenderableSnapshot.height`, `RenderableSnapshot.radius`, `RenderableSnapshot.text`, `RenderableSnapshot.source`, `RenderableSnapshot.fill`, `RenderableSnapshot.stroke`, `RenderableSnapshot.lineWidth`, `RenderableSnapshot.font`, `RenderableSnapshot.color`, `RenderableSnapshot.align`, `RenderableSnapshot.baseline`, and `RenderableSnapshot.maxWidth` in `src/render/Renderable.js`
- [X] T023 [US2] Implement deterministic ordering and eligibility filtering for data-model.md: `Renderable.layer`, `Renderable.zIndex`, `Renderable.visible`, `Renderable.type`, `Renderable.source`, and `RenderFramePlan` in `src/render/RenderMath.js`
- [X] T024 [US2] Implement `register/getState/update/release` for data-model.md: `Renderable.id`, `Renderable.name`, `Renderable.owner`, `Renderable.type`, `Renderable.space`, `Renderable.layer`, `Renderable.zIndex`, `Renderable.visible`, `Renderable.x`, `Renderable.y`, `Renderable.width`, `Renderable.height`, `Renderable.radius`, `Renderable.text`, `Renderable.source`, `Renderable.fill`, `Renderable.stroke`, `Renderable.lineWidth`, `Renderable.font`, `Renderable.color`, `Renderable.align`, `Renderable.baseline`, `Renderable.maxWidth`, and `ImageSource` with atomic validation, duplicate-name rejection, patch semantics, and retired identities in `src/render/RenderManager.js`
- [X] T025 [US2] Implement primitive draw command execution for data-model.md: `Renderable.type`, `RenderCommand.kind`, `RenderCommand.order`, `RenderCommand.x`, `RenderCommand.y`, `RenderCommand.width`, `RenderCommand.height`, `RenderCommand.radius`, `RenderCommand.text`, `RenderCommand.source`, `RenderCommand.fill`, `RenderCommand.stroke`, `RenderCommand.lineWidth`, `RenderCommand.font`, `RenderCommand.color`, `RenderCommand.align`, `RenderCommand.baseline`, and `RenderCommand.maxWidth` in `src/render/RenderManager.js` and `src/renderer/Canvas2DRenderer.js`
- [X] T026 [US2] Record operation/failure diagnostics for data-model.md: `RenderDiagnosticsSnapshot.renderableCount`, `RenderDiagnosticsSnapshot.renderableIds`, `RenderDiagnosticsSnapshot.lastOperation`, and `RenderDiagnosticsSnapshot.lastFailure` in `src/render/RenderDiagnostics.js` and `src/render/RenderManager.js`

**Checkpoint**: US2 independently testable; deterministic renderable submission, ordering, and eligibility work.

---

## Phase 5: User Story 3 - Camera-Aware Rendering (Priority: P2)

**Goal**: World-space renderables follow the active camera using the canonical 006 projection; screen-space renderables remain viewport-fixed; missing cameras fall back to identity.

**Independent Test**: With active camera transform/zoom, world renderables move and scale using the documented formula; screen renderables do not; with no camera, WORLD rendering uses identity.

**FR coverage**: FR-007, FR-008.

### Tests for User Story 3

> Write these tests first and confirm they fail before implementation.

- [X] T027 [P] [US3] Add camera projection/fallback unit tests for the 006 formula and identity fallback (FR-007, FR-008) in `tests/unit/render-math.test.js`
- [X] T028 [P] [US3] Add integration tests for active camera world-space and screen-space rendering (FR-007, FR-008) in `tests/integration/render-camera.test.js`

### Implementation for User Story 3

- [X] T029 [US3] Implement camera-aware draw planning using data-model.md: `Renderable.space`, `Renderable.x`, `Renderable.y`, `Renderable.width`, `Renderable.height`, `Renderable.radius`, `RenderCommand.x`, `RenderCommand.y`, `RenderCommand.width`, `RenderCommand.height`, `RenderCommand.radius`, and `RenderFramePlan`, applying the formula in contracts/renderables.md, in `src/render/RenderMath.js`
- [X] T030 [US3] Integrate optional camera/asset lookup for frame rendering without coupling renderables to camera internals in `src/engine/Engine.js` and `src/render/RenderManager.js`
- [X] T031 [US3] Handle missing/unresolved data-model.md: `Renderable.source` for `IMAGE` as frame-time skips with data-model.md: `RenderDiagnosticsSnapshot.skippedLastFrame` diagnostics in `src/render/RenderManager.js`

**Checkpoint**: US3 independently testable; camera-aware rendering works.

---

## Phase 6: User Story 4 - Diagnostics, Safety, and Lifecycle Integration (Priority: P2)

**Goal**: Rendering diagnostics, errors, lifecycle behavior, and edge-case containment are stable, observational, and safe.

**Independent Test**: Diagnostics frozen/cached/readable after disposal; invalid ops atomic; lifecycle transitions safe; invalid resize and backend failures contained; soak stable.

**FR coverage (hardening/containment)**: FR-010, FR-011, FR-012, FR-013, FR-014, FR-015, FR-020.

### Tests for User Story 4

> Write these tests first and confirm they fail before implementation.

- [X] T032 [P] [US4] Add diagnostics freeze/cache/observational/read-after-dispose tests (FR-010, FR-011) in `tests/unit/diagnostics-render.test.js`
- [X] T033 [P] [US4] Add lifecycle, failure containment, and invalid resize hardening tests for render manager/engine integration (FR-012, FR-013, FR-020) in `tests/integration/render-engine.test.js`
- [X] T034 [P] [US4] Add render soak test with 10,000 observational diagnostics reads and explicit no-render-state/no-operation-history mutation assertions (FR-014, SC-004) in `tests/integration/render-soak.test.js`

### Implementation for User Story 4

- [X] T035 [US4] Finalize diagnostics caching/invalidation for data-model.md: `RenderDiagnosticsSnapshot.state`, `RenderDiagnosticsSnapshot.renderableCount`, `RenderDiagnosticsSnapshot.renderableIds`, `RenderDiagnosticsSnapshot.drawnLastFrame`, `RenderDiagnosticsSnapshot.skippedLastFrame`, `RenderDiagnosticsSnapshot.lastOperation`, and `RenderDiagnosticsSnapshot.lastFailure` in `src/render/RenderDiagnostics.js` and `src/render/RenderManager.js`
- [X] T036 [US4] Harden error paths and disposal/release safety for data-model.md: `Renderable.id`, `Renderable.name`, `Renderable.owner`, `Renderable.type`, `Renderable.source`, `RenderManagerState`, and `RENDER_ERROR_CODES` in `src/render/RenderManager.js`, `src/errors/RenderError.js`, and `src/renderer/Canvas2DRenderer.js`
- [X] T037 [US4] Ensure `engine.info` remains unchanged and render diagnostics are exposed only through documented surfaces in `src/engine/Engine.js` and `src/index.js`
- [X] T038 [US4] Contain invalid resize failures with `INVALID_RESIZE_VALUE` and unchanged dimensions per contracts/engine-integration.md in `src/engine/Engine.js` and `src/renderer/Canvas2DRenderer.js`

**Checkpoint**: US4 independently testable; diagnostics/safety contracts pass.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Documentation, demo, and full validation.

- [X] T039 [P] Update rendering documentation and add the render demo entry to the existing demo list in `README.md`
- [X] T040 [P] Add rendering demo using public API in `examples/render-demo/index.html` and `examples/render-demo/main.js`
- [X] T041 Run full Docker validation, syntax/demo smoke checks, and explicit zero-runtime-dependency verification; mark tasks complete in `specs/010-rendering/tasks.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1**: No dependencies.
- **Phase 2**: Depends on Phase 1; blocks all user stories.
- **Phase 3 (US1)**: Depends on Phase 2; MVP frame pipeline.
- **Phase 4 (US2)**: Depends on Phase 3; adds renderable registry, ordering, and eligibility.
- **Phase 5 (US3)**: Depends on Phase 4; adds camera-aware draw planning.
- **Phase 6 (US4)**: Depends on Phases 3-5; hardens diagnostics/safety/soak.
- **Phase 7**: Depends on all desired stories.

### User Story Dependencies

- **US1 (P1)**: Foundation only - MVP.
- **US2 (P1)**: Depends on US1 frame/manager integration.
- **US3 (P2)**: Depends on US2 renderable model.
- **US4 (P2)**: Depends on US1-US3 behavior for full diagnostics/soak.

### Within Each User Story

- Tests must be written and fail before implementation.
- Shared scaffolding is complete before story implementation.
- Core manager/backend work precedes engine integration.
- Story checkpoint must pass before moving to the next priority.

### Parallel Opportunities

- T002, T004-T007 can run in parallel where files differ.
- US1 tests T009-T011 are parallel.
- US2 tests T018-T021 are parallel.
- US3 tests T027-T028 are parallel.
- US4 tests T032-T034 are parallel.
- Polish docs/demo T039-T040 are parallel.

---

## Parallel Example: User Story 1

```bash
# Launch all US1 tests together:
Task: "Add renderer/backend contract tests in tests/unit/render.test.js"
Task: "Add engine integration tests in tests/integration/render-engine.test.js"
Task: "Add render lifecycle/diagnostics baseline tests in tests/unit/diagnostics-render.test.js"

# Then implement lifecycle and backend before engine wiring:
Task: "Implement RenderManager lifecycle skeleton in src/render/RenderManager.js"
Task: "Extend backend primitive methods in src/renderer/Renderer.js and src/renderer/Canvas2DRenderer.js"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup.
2. Complete Phase 2: Foundational (blocks all stories).
3. Complete Phase 3: US1.
4. **STOP and VALIDATE**: Test US1 independently.
5. Demo the deterministic frame pipeline if ready.

### Incremental Delivery

1. Setup + Foundational → foundation ready.
2. US1 → deterministic frame pipeline (MVP).
3. US2 → renderables, ordering, eligibility, validation.
4. US3 → camera-aware world/screen rendering.
5. US4 → diagnostics, safety, soak.
6. Polish → docs, demo, full Docker validation.

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together.
2. After foundation:
   - Developer A: US1.
   - Developer B: US2 after US1 checkpoint.
   - Developer C: US3/US4 after dependencies are available.
3. Stories integrate independently at checkpoints.

---

## Notes

- `[P]` tasks use different files and have no unresolved dependencies.
- `[Story]` labels map tasks to spec.md user stories.
- All constrained data-model fields have explicit `data-model.md` + `Entity.field` citations in implementing tasks.
- Verify tests fail before implementing.
- Docker-only validation; no host Node/npm install.
- Keep `engine.info` unchanged; diagnostics only via render manager surfaces.
