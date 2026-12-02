# Tasks: Camera and Viewport

**Input**: Design documents from `/specs/006-camera-viewport/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Test tasks are included because FR-031 requires deterministic verification without a browser or wall-clock time, the success criteria require measurable verification, and `contracts/testability.md` defines the required fakes and scenarios. Tests are written first and must fail before implementation.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Single project**: `src/`, `tests/` at repository root
- Camera code lives in `src/camera/`; error code in `src/errors/CameraError.js`
- Tests live in `tests/unit/` and `tests/integration/`; fakes in `tests/fakes/`
- Browser demo lives in `examples/camera-demo/`

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create the module layout and verify the Docker-only environment without adding dependencies.

- [X] T001 Create camera module directives and canonical state vocabularies in `src/camera/config.js`, covering `data-model.md` `PointSnapshot.x`, `PointSnapshot.y`, `Viewport.width`, `Viewport.height`, `WorldBounds.minX`, `WorldBounds.minY`, `WorldBounds.maxX`, `WorldBounds.maxY`, `CameraStateSnapshot.position`, `CameraStateSnapshot.rotation`, `CameraStateSnapshot.zoom`, `CameraStateSnapshot.viewport`, `CameraStateSnapshot.bounds`, `Camera.state` and `CameraManager.state`; include `CameraState` (`LIVE`, `DESTROYED`), `CameraManagerState` (`DETACHED`, `ACTIVE`, `SUSPENDED`, `DISPOSED`) and frozen defaults `{ x: 0, y: 0 }`, `0`, `1`, `{ width: 1, height: 1 }` and `null` per R-004 and R-009.
- [X] T002 [P] Verify `compose.yaml`, `package.json` and `scripts/serve.js` run the existing test and demo commands from `quickstart.md` unchanged in `package.json`; record no new npm packages.
- [X] T003 [P] Verify `src/index.js` needs no Setup change and leave its imports untouched; public camera exports are added in T010 after the skeleton exists, per `contracts/camera-api.md`.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Build the shared error, camera, math, diagnostics, fake and manager skeleton primitives that every user story needs.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T004 Implement `src/errors/CameraError.js` with the stable codes from `contracts/errors.md`, extending the `EngineError` shape in `src/errors/EngineError.js` and carrying `code`, `message`, `phase`, `field` and `details` per R-008.
- [X] T005 [P] Implement the `Camera` skeleton in `src/camera/Camera.js`, honoring `data-model.md` `Camera.id`, `Camera.entityId`, `Camera.state`, `Camera._position`, `Camera._rotation`, `Camera._zoom`, `Camera._viewport`, `Camera._bounds`, `Camera._registrationOrder` and `Camera._owner`; store an immutable identity, alias and owner, expose only `id`, `entityId` and `state`, and reject public mutation per `contracts/camera-api.md`.
- [X] T006 [P] Implement pure validation and snapshot helpers in `src/camera/CameraMath.js`, honoring `data-model.md` `PointSnapshot.x`, `PointSnapshot.y`, `Viewport.width`, `Viewport.height`, `WorldBounds.minX`, `WorldBounds.minY`, `WorldBounds.maxX`, `WorldBounds.maxY`, `CameraStateSnapshot.position`, `CameraStateSnapshot.rotation`, `CameraStateSnapshot.zoom`, `CameraStateSnapshot.viewport` and `CameraStateSnapshot.bounds`; validate finite values, positive zoom, positive viewport dimensions and ordered bounds, and build deeply frozen point and state snapshots per R-001, R-002, R-003, R-004 and R-006.
- [X] T007 [P] Implement the frozen snapshot builder skeleton in `src/camera/CameraDiagnostics.js`, honoring `data-model.md` `DiagnosticsSnapshot.state`, `DiagnosticsSnapshot.cameraCount`, `DiagnosticsSnapshot.cameraIds`, `DiagnosticsSnapshot.activeCameraId`, `DiagnosticsSnapshot.lastOperation`, `DiagnosticsSnapshot.lastFailure`, `OperationRecord.sequence`, `OperationRecord.operation`, `OperationRecord.cameraId`, `OperationRecord.outcome`, `OperationRecord.code`, `OperationRecord.phase`, `OperationRecord.field`, `FailureRecord.code`, `FailureRecord.message`, `FailureRecord.phase`, `FailureRecord.field` and `FailureRecord.cameraId` per `contracts/diagnostics.md`.
- [X] T008 [P] Implement `tests/fakes/FakeCameraObserver.js` and extend `tests/fakes/FakeEntitySink.js` with the members and deterministic logging behavior defined in `contracts/testability.md`, including injected identifiers, idempotent camera observer attachment, one-shot disposal notification and diagnostics sampling without mutation.
- [X] T009 Create a minimal `src/camera/CameraManager.js` skeleton with constructor state `DETACHED`, an empty ordered registry and all internal fields from `data-model.md` `CameraManager.state`, `CameraManager._registry`, `CameraManager._destroyedIds`, `CameraManager._activeCameraId`, `CameraManager._nextRegistration`, `CameraManager._operationSequence`, `CameraManager._lastOperation`, `CameraManager._lastFailure`, `CameraManager._diagnosticsCache` and `CameraManager._entityObserver` per R-005, R-008, R-009 and R-011; do not implement registration, setters, projection or bounds yet.
- [X] T010 Export `Camera`, `CameraManager`, `CameraState`, `CameraManagerState`, `CameraDiagnostics`, `CameraError` and `CAMERA_ERROR_CODES` from `src/index.js` per `contracts/camera-api.md`; keep all feature 001–005 tests passing.

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Register and Configure Cameras (Priority: P1) 🎯 MVP

**Goal**: A developer can register a reusable camera record, read deterministic defaults and update camera fields independently without rendering or browser coupling.

**Independent Test**: Register two cameras, read their defaults, change one camera's position, rotation, zoom and viewport size, and verify the other camera is unchanged and all reads are consistent.

### Tests for User Story 1

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T011 [P] [US1] Write `tests/unit/cameras.test.js` covering registration, identity aliases, default camera values, independent field updates, frozen state snapshots, `cameraIds`, `hasCamera`, duplicate registration, unknown/destroyed/foreign targets and isolation between cameras, citing `data-model.md` `Camera.id`, `Camera.entityId`, `Camera.state`, `Camera._owner`, `Camera._registrationOrder`, `CameraStateSnapshot.position`, `CameraStateSnapshot.rotation`, `CameraStateSnapshot.zoom`, `CameraStateSnapshot.viewport`, `CameraStateSnapshot.bounds`, `CameraManager._registry`, `CameraManager._destroyedIds` and `CameraManager._activeCameraId`, plus `contracts/errors.md`.
- [X] T012 [P] [US1] Write `tests/integration/camera-entity.test.js` using `tests/fakes/FakeEntitySink.js` to verify registration from entity identities and entity-like objects, manager isolation, automatic activation of the first camera, unchanged active selection on later registration and unchanged values for untouched identities, citing `data-model.md` `Camera.entityId`, `Camera._owner`, `CameraManager._registry` and `CameraManager._activeCameraId` per `contracts/camera-api.md`.

### Implementation for User Story 1

- [X] T013 [US1] Implement `manager.register(entity)` in `src/camera/CameraManager.js`, assigning `data-model.md` `Camera.id` and `Camera.entityId` from the entity identity, setting `Camera.state` to `LIVE`, storing `Camera._owner`, initializing `Camera._registrationOrder`, inserting into `CameraManager._registry` in registration order, incrementing `CameraManager._nextRegistration`, automatically activating the first camera by setting `CameraManager._activeCameraId`, and rejecting duplicate live or destroyed identities with `DUPLICATE_CAMERA` before any mutation per R-005.
- [X] T014 [US1] Implement `manager.getState(target?)`, `setPosition(target, x, y)`, `setRotation(target, radians)`, `setZoom(target, zoom)` and `setViewport(target, width, height)` in `src/camera/CameraManager.js`, using `data-model.md` `Camera._position`, `Camera._rotation`, `Camera._zoom`, `Camera._viewport`, `CameraStateSnapshot.position`, `CameraStateSnapshot.rotation`, `CameraStateSnapshot.zoom` and `CameraStateSnapshot.viewport` so each setter validates before writing only its own field and returns a new deeply frozen state snapshot per R-003, R-004 and FR-013.
- [X] T015 [US1] Add target resolution and `manager.hasCamera(target)` in `src/camera/CameraManager.js`, resolving strings, owned `Camera` handles and entity-like objects through `data-model.md` `CameraManager._registry` and `Camera._owner`, rejecting invalid targets, foreign camera/entity references, destroyed identities and unknown identities with `INVALID_ENTITY`, `FOREIGN_CAMERA`, `CAMERA_DESTROYED` and `UNKNOWN_CAMERA` from `contracts/errors.md`, returning `true` only for a live camera owned by this manager, never throwing or recording from `hasCamera`, and leaving `data-model.md` `CameraManager._registry` unchanged.
- [X] T016 [US1] Implement `manager.getActive()`, `manager.setActive(target)` and `manager.clearActive()` in `src/camera/CameraManager.js`, changing only `data-model.md` `CameraManager._activeCameraId` after target validation, returning the opaque live `Camera` handle or `null`, preserving registration order, and ensuring omitted-target state reads reject with `NO_ACTIVE_CAMERA` when selection is cleared per R-005 and `contracts/camera-api.md`.

**Checkpoint**: User Story 1 is fully functional and testable independently.

---

## Phase 4: User Story 2 - Project World Positions to Screen Positions (Priority: P1)

**Goal**: A developer can project a world point into deterministic, immutable viewport coordinates using the active or explicitly named camera.

**Independent Test**: Configure a camera, project several world points, verify deterministic translate-rotate-scale-translate results, repeated-read equivalence and unchanged earlier snapshots.

### Tests for User Story 2

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T017 [US2] Write `tests/unit/camera-math.test.js` covering forward projection center mapping, positive zoom scaling, counter-rotation by negative camera rotation, active-camera fallback, explicit target selection, no-active rejection, repeated-read equivalence and earlier-snapshot immutability, citing `data-model.md` `PointSnapshot.x`, `PointSnapshot.y`, `Camera._position`, `Camera._rotation`, `Camera._zoom`, `Camera._viewport`, `CameraManager._activeCameraId` and `CameraStateSnapshot.viewport`, plus `contracts/math.md`.

### Implementation for User Story 2

- [X] T018 [US2] Implement the world-to-screen projection helper in `src/camera/CameraMath.js`, applying the formula in `contracts/math.md` using only `data-model.md` `Camera._position`, `Camera._rotation`, `Camera._zoom`, `Viewport.width`, `Viewport.height` and finite `PointSnapshot.x`/`PointSnapshot.y` values, and returning a new deeply frozen point per R-001 and R-003.
- [X] T019 [US2] Implement `manager.worldToScreen(point, target?)` in `src/camera/CameraManager.js`, resolving an explicit camera target or `data-model.md` `CameraManager._activeCameraId`, rejecting omitted targets with `NO_ACTIVE_CAMERA` and field `target`, reading `CameraStateSnapshot.position`, `CameraStateSnapshot.rotation`, `CameraStateSnapshot.zoom` and `CameraStateSnapshot.viewport` without mutation, and delegating to `CameraMath` per FR-008, FR-009 and FR-012.
- [X] T020 [US2] Verify in `src/camera/CameraMath.js` and `src/camera/CameraManager.js` that forward projection never rewrites `data-model.md` `Camera._position`, `Camera._rotation`, `Camera._zoom`, `Camera._viewport`, `CameraManager._registry` or `CameraManager._activeCameraId`, and that an earlier point snapshot remains unchanged after later camera mutations per FR-013.

**Checkpoint**: User Story 2 is fully functional and testable independently.

---

## Phase 5: User Story 3 - Convert Screen Positions Back to World Positions (Priority: P1)

**Goal**: A developer can invert a screen point back into world coordinates so pointer tools and debug overlays can be validated against projected world points.

**Independent Test**: Choose a camera configuration, round-trip 1,000 world points within 1e-9 per component, invert the viewport center to the camera position and reject non-finite coordinates.

### Tests for User Story 3

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T021 [US3] Extend `tests/unit/camera-math.test.js` with screen-to-world center inversion, 1,000-point round trips within 1e-9, repeated-read equivalence, earlier-snapshot immutability, non-finite coordinate rejection and zero-zoom rejection, citing `data-model.md` `PointSnapshot.x`, `PointSnapshot.y`, `Camera._position`, `Camera._rotation`, `Camera._zoom`, `Viewport.width`, `Viewport.height` and `CameraStateSnapshot.viewport`, plus `contracts/math.md` and `contracts/errors.md`.

### Implementation for User Story 3

- [X] T022 [US3] Implement the screen-to-world inversion helper in `src/camera/CameraMath.js`, applying the inverse formula in `contracts/math.md` using `data-model.md` `Camera._position`, `Camera._rotation`, `Camera._zoom`, `Viewport.width`, `Viewport.height` and finite `PointSnapshot.x`/`PointSnapshot.y` values, validating positive zoom before division, and returning a new deeply frozen point per R-001, R-002 and R-003.
- [X] T023 [US3] Implement `manager.screenToWorld(point, target?)` in `src/camera/CameraManager.js`, resolving an explicit camera target or `data-model.md` `CameraManager._activeCameraId`, rejecting no-active and non-finite coordinate requests with the documented `CameraError` shape, reading `CameraStateSnapshot.position`, `CameraStateSnapshot.rotation`, `CameraStateSnapshot.zoom` and `CameraStateSnapshot.viewport` without mutation, and delegating to `CameraMath` per FR-011 and FR-033.
- [X] T024 [US3] Verify in `src/camera/CameraMath.js` and `src/camera/CameraManager.js` that `screenToWorld(worldToScreen(P))` returns the original point within 1e-9 per component for finite inputs and positive zoom, and that inversion never changes `data-model.md` `Camera._position`, `Camera._rotation`, `Camera._zoom`, `Camera._viewport`, `CameraManager._registry` or `CameraManager._activeCameraId` per FR-014 and FR-013.

**Checkpoint**: User Stories 1–3 work independently.

---

## Phase 6: User Story 4 - Keep Framing Deterministic Across Viewport and Bounds Changes (Priority: P2)

**Goal**: A developer can resize the viewport and apply optional world bounds while camera framing remains predictable and rotation-neutral.

**Independent Test**: Set viewport dimensions and bounds, change camera position, zoom and viewport size, verify the axis-aligned visible rectangle stays inside bounds whenever it fits, verify oversized viewport centering and verify clearing bounds removes the constraint.

### Tests for User Story 4

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T025 [P] [US4] Write `tests/unit/camera-bounds.test.js` covering viewport-only changes, position/zoom/viewport clamping, oversized viewport centering, rotation-neutral bounds behavior, clearing bounds, invalid bounds rejection and rejection atomicity, citing `data-model.md` `Viewport.width`, `Viewport.height`, `WorldBounds.minX`, `WorldBounds.minY`, `WorldBounds.maxX`, `WorldBounds.maxY`, `Camera._position`, `Camera._rotation`, `Camera._zoom`, `Camera._viewport`, `Camera._bounds`, `CameraStateSnapshot.viewport` and `CameraStateSnapshot.bounds`, plus `contracts/bounds.md`.

### Implementation for User Story 4

- [X] T026 [US4] Implement bounds validation and `manager.setBounds(target, bounds)`/`manager.clearBounds(target)` in `src/camera/CameraManager.js`, using `data-model.md` `WorldBounds.minX`, `WorldBounds.minY`, `WorldBounds.maxX`, `WorldBounds.maxY`, `Camera._bounds` and `CameraStateSnapshot.bounds`, treating `null` as clear, rejecting invalid rectangles before mutation and storing a deeply frozen bounds value or `null` per R-006 and FR-015–FR-019.
- [X] T027 [US4] Implement the bounds clamping helper in `src/camera/CameraMath.js`, using `data-model.md` `Viewport.width`, `Viewport.height`, `Camera._zoom`, `Camera._position`, `WorldBounds.minX`, `WorldBounds.minY`, `WorldBounds.maxX` and `WorldBounds.maxY` to clamp the stored axis-aligned viewport rectangle and center it when it cannot fit, ignoring `Camera._rotation` per R-006 and `contracts/bounds.md`.
- [X] T028 [US4] Wire bounds clamping into `manager.setPosition()`, `manager.setZoom()`, `manager.setViewport()`, `manager.setBounds()` and `manager.clearBounds()` in `src/camera/CameraManager.js`, rewriting only `data-model.md` `Camera._position` when `Camera._bounds` is present and leaving `Camera._rotation`, active selection and untouched cameras unchanged per FR-016–FR-018.
- [X] T029 [US4] Verify in `src/camera/CameraManager.js` and `src/camera/CameraMath.js` that rotation changes never invoke bounds clamping, `manager.clearBounds()` leaves the resulting `data-model.md` `Camera._position` intact, projections use the clamped stored position, and invalid bounds leave `Camera._bounds` and `CameraManager._registry` unchanged per FR-016, FR-017, FR-018 and FR-021.

**Checkpoint**: User Stories 1–4 work independently.

---

## Phase 7: User Story 5 - Reject Invalid Camera Operations (Priority: P2)

**Goal**: Invalid camera data and targets fail at the point of misuse with stable, actionable information and no partial state change.

**Independent Test**: Submit non-finite values, invalid points, zero or negative zoom and viewport dimensions, invalid bounds, unknown targets, destroyed targets, foreign cameras and missing active cameras; verify codes, phases, fields, diagnostics records and unchanged state.

### Tests for User Story 5

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T030 [P] [US5] Write `tests/unit/camera-errors.test.js` covering every `contracts/errors.md` code reachable before lifecycle implementation, validation priority, phase and field rules, and no state mutation for invalid values, points, bounds and targets, deferring `INVALID_TRANSITION` and `MANAGER_DISPOSED` assertions to T035, citing `data-model.md` `OperationRecord.code`, `OperationRecord.phase`, `OperationRecord.field`, `OperationRecord.outcome`, `FailureRecord.code`, `FailureRecord.message`, `FailureRecord.phase`, `FailureRecord.field`, `CameraManager._registry`, `Camera._position`, `Camera._zoom`, `Camera._viewport` and `Camera._bounds`.
- [X] T031 [US5] Extend `tests/integration/camera-entity.test.js` with rejection atomicity and foreign-manager scenarios using `tests/fakes/FakeEntitySink.js`, verifying that rejected operations leave both registries, bounds and active selection unchanged; leave diagnostics exposure assertions to T038, citing `data-model.md` `Camera._owner`, `Camera._bounds`, `CameraManager._registry` and `CameraManager._activeCameraId` per `contracts/errors.md`.

### Implementation for User Story 5

- [X] T032 [US5] Complete validation priority in `src/camera/CameraManager.js`, `src/camera/CameraMath.js` and `src/errors/CameraError.js`, checking manager disposal, target shape, target resolution, point coordinates, position, rotation, zoom, viewport and bounds in the order defined by `contracts/errors.md`, and throwing `CameraError` with the documented `phase` and `field` before any mutation.
- [X] T033 [US5] Record every successful mutation, point read, internal destroy notification, state-changing lifecycle transition and rejection in `src/camera/CameraManager.js`, incrementing `data-model.md` `CameraManager._operationSequence` and replacing `CameraManager._lastOperation` with all `OperationRecord` fields: `sequence`, `operation`, `cameraId`, `outcome`, `code`, `phase` and `field`, and replacing `CameraManager._lastFailure` with all `FailureRecord` fields: `code`, `message`, `phase`, `field` and `cameraId`, per R-009 and `contracts/diagnostics.md`.
- [X] T034 [US5] Verify in `src/camera/CameraManager.js` that rejected operations leave `data-model.md` `CameraManager._registry`, `CameraManager._activeCameraId`, `Camera._position`, `Camera._rotation`, `Camera._zoom`, `Camera._viewport` and `Camera._bounds` unchanged, and that successful identity, state, active-camera identity, diagnostics reads and `hasCamera()` do not alter `CameraManager._operationSequence` or `CameraManager._lastOperation` per FR-020, FR-021 and `contracts/diagnostics.md`.

**Checkpoint**: User Stories 1–5 work independently.

---

## Phase 8: User Story 6 - Keep Camera Lifecycle and Diagnostics Explicit (Priority: P3)

**Goal**: Camera lifetime is explicitly controlled, engine lifecycle changes preserve camera state, entity destruction has a deterministic active-camera fallback, and diagnostics are frozen and observational.

**Independent Test**: Destroy the active camera and verify the first remaining camera becomes active; dispose the manager and verify records are cleared with readable diagnostics; attach to an engine and verify pause, resume, stop and visibility changes leave camera values unchanged.

### Tests for User Story 6

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T035 [P] [US6] Write `tests/unit/camera-lifecycle.test.js` covering manager transitions and `INVALID_TRANSITION`/`MANAGER_DISPOSED` assertions, unchanged cameras while suspended, entity destruction notifications, active-camera fallback in registration order, unknown-identity ignore behavior, manager disposal, repeated `dispose()` idempotency with no second disposal record, later-operation rejection and fresh-manager state, citing `data-model.md` `CameraManager.state`, `Camera.state`, `CameraManager._destroyedIds`, `CameraManager._registry`, `CameraManager._activeCameraId`, `Camera._registrationOrder`, `CameraManager._entityObserver`, `CameraManager._lastOperation` and `OperationRecord.operation`.
- [X] T036 [P] [US6] Write `tests/unit/diagnostics-camera.test.js` covering frozen nested snapshots, all `DiagnosticsSnapshot`, `OperationRecord` and `FailureRecord` fields, no state change on read and disposal observability, citing `data-model.md` `CameraManager._diagnosticsCache`, `CameraManager._lastOperation` and `CameraManager._lastFailure`.
- [X] T037 [P] [US6] Write `tests/integration/camera-engine.test.js` verifying `attachCameras()`, entity observer wiring in both attachment orders, 100 pause → resume → stop → start cycles plus hidden/visible visibility transitions with unchanged camera data, exact disposal ordering and no game loop handoff, citing `data-model.md` `CameraManager.state`, `Camera._position`, `Camera._rotation`, `Camera._zoom`, `Camera._viewport`, `Camera._bounds`, `CameraManager._activeCameraId`, `CameraManager._entityObserver` and `contracts/engine-integration.md`.
- [X] T038 [P] [US6] Write `tests/integration/camera-diagnostics.test.js` verifying `manager.diagnostics` and `engine.cameras.diagnostics`, correct counts, identities in registration order, active selection and latest rejection after mutations, unchanged `engine.info` keys and post-disposal readability per `contracts/diagnostics.md`.

### Implementation for User Story 6

- [X] T039 [US6] Implement `attach()`, `suspend()` and `resume()` in `src/camera/CameraManager.js` so only `data-model.md` `CameraManager.state`, `CameraManager._operationSequence` and `CameraManager._lastOperation` change through a successful `lifecycle` record, leaving `Camera.state`, `Camera._position`, `Camera._rotation`, `Camera._zoom`, `Camera._viewport`, `Camera._bounds`, `CameraManager._activeCameraId` and `CameraManager._registry` untouched per R-010 and `contracts/engine-integration.md`.
- [X] T040 [US6] Implement `manager.dispose()` in `src/camera/CameraManager.js`, marking every `Camera.state` as `DESTROYED`, clearing `CameraManager._registry`, `Camera._bounds` and `CameraManager._entityObserver`, setting terminal `CameraManager.state`, clearing `CameraManager._activeCameraId`, recording one final `dispose` operation, treating repeated calls as idempotent no-ops that do not record a second disposal, and leaving diagnostics readable per FR-024 and R-009.
- [X] T041 [US6] Implement `manager.onEntityDestroyed(entityId)` and `manager.onEntityManagerDisposed()` in `src/camera/CameraManager.js`, marking the target `Camera.state` as `DESTROYED`, recording `CameraManager._destroyedIds`, removing it from `CameraManager._registry`, recording one successful `destroy` operation with the target identity, activating the first remaining camera by `Camera._registrationOrder` when the destroyed camera was `CameraManager._activeCameraId`, and unlinking `CameraManager._entityObserver` on entity-manager disposal per R-005 and FR-023.
- [X] T042 [US6] Add `attachCameraObserver(observer)` to `src/entity/EntityManager.js` and wire notifications from `destroyEntity()` and `dispose()` while preserving feature 004 and 005 behavior when no camera observer is attached, per `contracts/engine-integration.md`.
- [X] T043 [US6] Add `attachCameras(manager)`, the read-only `cameras` getter, entity observer wiring through `attachCameraObserver()` in both attachment orders, lifecycle/disposal mapping and neutral hidden/visible visibility handling to `src/engine/Engine.js`, with disposal order scenes → entities → transforms → cameras → renderer → input, no game loop handoff and no `engine.info` change per `contracts/engine-integration.md`.
- [X] T044 [US6] Complete the snapshot builder in `src/camera/CameraDiagnostics.js` and wire `manager.diagnostics` in `src/camera/CameraManager.js` to a cached snapshot built from `data-model.md` `CameraManager._diagnosticsCache`, `CameraManager.state`, `CameraManager._registry`, `CameraManager._activeCameraId`, `CameraManager._lastOperation`, `CameraManager._lastFailure`, `Camera.id` and `Camera._registrationOrder`, with every `DiagnosticsSnapshot`, `OperationRecord` and `FailureRecord` field deeply frozen and invalidated only on observable change per FR-028 and `contracts/diagnostics.md`.
- [X] T045 [US6] Verify in `src/camera/CameraManager.js`, `src/camera/CameraDiagnostics.js` and `src/engine/Engine.js` that diagnostics remain readable after disposal with `DISPOSED` state, zero cameras, empty identity array, retained latest records and the same snapshot through `engine.cameras.diagnostics`, and that reads never project a point, change `CameraManager._activeCameraId`, alter `CameraManager._registry` or append to `CameraManager._operationSequence` per FR-029 and `contracts/diagnostics.md`.

**Checkpoint**: All user stories are independently functional.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Demonstration, documentation, performance evidence and final validation.

- [X] T046 [P] Create `examples/camera-demo/index.html` and `examples/camera-demo/main.js` using only the public API from `contracts/camera-api.md`, showing registration, active-camera selection, position/rotation/zoom/viewport updates, world-to-screen and screen-to-world snapshots, bounds clamping, invalid input rejection, active-camera fallback on entity destruction, pause/resume and live diagnostics.
- [X] T047 [P] Document camera setup, defaults, projection math, bounds, errors, lifecycle, diagnostics and Docker validation commands in `README.md` using `quickstart.md` as the reference.
- [X] T048 [P] Implement `tests/integration/camera-soak.test.js` with 1,000 cameras, 1,000 updates, 10,000 projection or inversion reads and 100 pause → resume → stop → start cycles plus visibility transitions, verifying no stale camera records, frozen snapshots, exact diagnostics fields and mean point-read handoff below 0.167 ms (1 percent of the 16.67 ms frame budget), with the benchmark boundary immediately before and after the read loop using a test-only `node:perf_hooks` clock per `contracts/testability.md`.
- [X] T049 Audit `src/camera/`, `src/errors/CameraError.js`, `src/entity/EntityManager.js`, `src/engine/Engine.js` and `src/index.js` to confirm zero runtime dependencies and no camera imports from renderer, scene, input, physics, asset, clock, network or browser modules, per FR-030, FR-031, FR-032 and the constitution.
- [X] T050 Run full validation from `quickstart.md`: `docker compose run --rm engine-tests npm test`, the soak test, syntax checks across `src`, `tests` and `examples`, and HTTP checks for `examples/camera-demo/` using the existing `scripts/serve.js`.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories
- **User Stories (Phases 3–8)**: Implement in priority order; each story has its own independent test criteria, and later stories reuse the shared camera primitives from earlier stories
- **Polish (Phase 9)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational — no dependencies on other stories
- **User Story 2 (P1)**: Can start after Foundational and US1 registration/configuration — projection tests arrange cameras through the US1 API
- **User Story 3 (P1)**: Can start after US2 because both directions share `tests/unit/camera-math.test.js` and the same math module contract
- **User Story 4 (P2)**: Can start after Foundational and US1/US3 — bounds tests arrange camera values and verify both projection directions
- **User Story 5 (P2)**: Can start after US1–US4 — error tests exercise registration, projection, inversion and bounds paths; lifecycle error assertions are deferred to US6
- **User Story 6 (P3)**: Can start after Foundational and US1/US5 — lifecycle and diagnostics tests need camera records, rejections and observer fakes to observe
- Stories that edit `CameraManager.js`, `EntityManager.js`, `Engine.js` or `src/index.js` should be coordinated when worked in parallel

### Within Each User Story

- Tests are written first and must fail before implementation
- Foundational primitives precede story integration
- Core math and manager behavior precede entity and engine wiring
- Story checkpoint must pass before moving to the next priority

### Parallel Opportunities

- T002 and T003 can run in parallel during Setup
- T005, T006, T007 and T008 can run in parallel during Foundational after T004; T009 and T010 wait for the primitives
- Test pairs within independent story phases can run in parallel: T011/T012, T025 alone, T030 alone, and T035/T036/T037/T038
- T017 and T021 must remain sequential because they share `tests/unit/camera-math.test.js`
- T046, T047 and T048 can run in parallel during Polish
- Different stories can be assigned to different developers, with `CameraManager.js`, `EntityManager.js` and `Engine.js` treated as shared coordination points

---

## Parallel Example: User Story 1

```bash
# Launch all tests for User Story 1 together:
Task: "Write tests/unit/cameras.test.js"
Task: "Write tests/integration/camera-entity.test.js"

# Then implement after both tests fail:
Task: "Implement register in src/camera/CameraManager.js"
Task: "Implement state reads and setters in src/camera/CameraManager.js"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Test camera registration, defaults and independent updates independently
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Stories 2 and 3 → Test projection and inversion independently → Deploy/Demo
4. Add User Story 4 → Test viewport and bounds independently → Deploy/Demo
5. Add User Stories 5 and 6 → Test errors, lifecycle, entity integration and diagnostics independently → Deploy/Demo
6. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Stories 1, 2 and 3
   - Developer B: User Stories 4 and 5
   - Developer C: User Story 6
3. Stories complete and integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Verify tests fail before implementing
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same-file conflicts, cross-story dependencies that break independence
