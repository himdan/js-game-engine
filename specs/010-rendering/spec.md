# Feature Specification: Rendering

**Feature Branch**: `010-rendering`  
**Created**: 2026-12-01  
**Status**: Draft  
**Input**: User description: "Rendering - add a modular rendering subsystem for the 2D engine with renderer backend abstraction, deterministic frame rendering, renderable submission, camera-aware drawing, and testable diagnostics while preserving engine lifecycle and separation of concerns; refinement resolves invalid-renderable handling, culling/eligibility, image source formats, resize validation, duplicate names, and update patch semantics."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Render Frame Through Backend Abstraction (Priority: P1)

A game developer initializes the engine with a rendering surface and receives a deterministic render lifecycle each frame. The rendering backend clears/prepares the frame, draws submitted render output, and finalizes the frame without exposing backend-specific details to game logic.

**Why this priority**: Rendering is a core engine capability; without a reliable frame pipeline no visible game output is possible.

**Independent Test**: Initialize engine with a fake renderer/surface, start loop/tick, verify begin/clear/draw/end ordering, valid resize behavior, invalid resize rejection, and disposal cleanup through public/runtime contracts.

**Acceptance Scenarios**:

1. **Given** an initialized engine with a valid rendering surface, **When** a frame executes, **Then** rendering begins, active scene/render hooks execute in documented order, and rendering ends exactly once.
2. **Given** a configured background clear value, **When** a frame begins, **Then** the frame is prepared deterministically using that configuration.
3. **Given** a resized rendering surface or valid explicit resize request, **When** rendering continues, **Then** subsequent frames use the updated dimensions without corrupting engine state.
4. **Given** engine disposal, **When** disposal completes, **Then** renderer resources owned by the engine are released and further render operations follow lifecycle error contracts.
5. **Given** an explicit resize request with zero or negative dimensions, **When** the request is made, **Then** it is rejected atomically with a stable error and the existing dimensions are retained.

---

### User Story 2 - Submit and Order Renderables (Priority: P1)

A developer submits 2D renderables (such as shapes, images/sprites, or text primitives) through a stable rendering interface and controls draw order. The rendering system draws them deterministically during the render phase.

**Why this priority**: Developers need a reusable way to display game objects; manual ad-hoc canvas drawing in every hook does not scale.

**Independent Test**: Register/submit renderables with layer/zIndex and transforms, execute render pass, and verify deterministic ordering, visibility and documented draw-eligibility decisions, and no mutation of submitted game state.

**Acceptance Scenarios**:

1. **Given** renderables with different layers or zIndex values, **When** a frame renders, **Then** they are drawn in deterministic documented order.
2. **Given** a renderable marked invisible or outside documented draw eligibility, **When** a frame renders, **Then** it is skipped without affecting other renderables.
3. **Given** identical renderable submissions across runs, **When** rendered, **Then** draw order and observable render commands/results are identical.
4. **Given** invalid renderable data, **When** submission or registration occurs, **Then** the operation is rejected atomically with stable diagnostics/errors as documented.
5. **Given** multiple unnamed submissions, **When** registered, **Then** each is a distinct renderable with a manager-assigned identity; given a duplicate live name, **When** registered, **Then** the operation is rejected atomically.
6. **Given** an update request with mutable fields, **When** submitted, **Then** it applies atomically and returns a fresh frozen snapshot; given unknown or immutable fields, **When** submitted, **Then** the request is rejected atomically.

---

### User Story 3 - Camera-Aware Rendering (Priority: P2)

A developer renders world-space content through an active camera/viewport so visible output reflects camera position, zoom, and viewport boundaries while UI/screen-space content can remain screen-fixed when specified.

**Why this priority**: Camera integration is necessary for real 2D scenes, but it builds on the core frame and renderable pipeline.

**Independent Test**: Attach camera manager, set active camera transform/viewport, render world and screen-space renderables, and verify resulting draw transforms/visible set match camera contracts.

**Acceptance Scenarios**:

1. **Given** an active camera with position and zoom, **When** world-space renderables are drawn, **Then** their rendered placement reflects camera transform deterministically.
2. **Given** no active camera, **When** rendering occurs, **Then** behavior follows documented default (identity/world-to-screen fallback) without failure.
3. **Given** screen-space renderables, **When** camera moves or zooms, **Then** screen-space renderables remain fixed to the viewport as documented.

---

### User Story 4 - Diagnostics, Safety, and Lifecycle Integration (Priority: P2)

A developer can inspect rendering diagnostics and rely on safe lifecycle behavior. Rendering integrates with engine lifecycle and existing subsystems without coupling game logic to backend details.

**Why this priority**: Observability and safe failure behavior are required for engine-quality reliability and regression prevention.

**Independent Test**: Read diagnostics during init/render/resize/dispose, trigger invalid operations and renderer failures, verify stable errors, frozen diagnostics, and no `engine.info` contract breakage.

**Acceptance Scenarios**:

1. **Given** rendering operations occur, **When** diagnostics are read, **Then** snapshots are frozen, bounded, and reflect documented fields.
2. **Given** an invalid render operation, **When** it is rejected, **Then** no committed render state changes except documented diagnostics/failure records.
3. **Given** engine lifecycle transitions, **When** pause/resume/stop/dispose occur, **Then** rendering behavior follows documented lifecycle rules and does not corrupt other subsystems.

### Edge Cases

- What happens when no renderables are submitted for a frame? **Resolution**: The frame completes normally with zero drawn and zero skipped renderables.
- How does rendering handle a missing/invalid 2D context or backend initialization failure? **Resolution**: The failure is rejected with a stable backend initialization error and no partial render state is committed.
- What happens when a renderable references an asset that is missing, unloaded, released, destroyed, or unresolvable? **Resolution**: A valid source reference that is unavailable at draw time is skipped and counted in skipped diagnostics; an invalid source shape is rejected at submission/update.
- How are duplicate render IDs/names or duplicate submissions handled? **Resolution**: IDs are manager-assigned, monotonic, and never reused; names are optional, trimmed, non-empty, and unique among live renderables; duplicate names reject atomically; unnamed submissions remain distinct.
- What happens when layer/zIndex values are non-finite or invalid? **Resolution**: They are rejected atomically at submission/update with a stable field-level error.
- How does system behave when active camera is disposed/released between frames? **Resolution**: The next WORLD-space frame uses the documented identity fallback or a stable camera-unavailable diagnostic, and rendering continues.
- What happens when render and update hooks throw errors? **Resolution**: Existing engine error containment applies; the frame is finalized and the error is reported consistently with the engine error contract.
- How are zero/negative resize dimensions handled? **Resolution**: The request is rejected atomically with a stable error/field and existing dimensions are retained.
- What happens when world and screen-space renderables share same layer/zIndex? **Resolution**: Both use the same deterministic ordering rule—layer, then zIndex, then stable insertion/registration order; space does not change the sort key.
- How does renderer behave when disposed engine or detached manager is used? **Resolution**: Mutating and render operations reject with stable lifecycle errors; diagnostics remain readable where documented.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a rendering subsystem with a backend abstraction that isolates game logic from concrete rendering technology.
- **FR-002**: System MUST support an initial 2D canvas backend compatible with existing engine initialization and lifecycle contracts.
- **FR-003**: System MUST execute rendering in deterministic frame order: prepare frame, scene/render hooks as contractually defined, finalize frame.
- **FR-004**: System MUST allow developers to submit or register renderable 2D outputs through a documented stable interface.
- **FR-005**: System MUST support deterministic draw ordering using documented layer/zIndex rules.
- **FR-006**: System MUST support at least basic 2D renderable types required for 2D foundation (documented shape/image/text primitives as scoped by contracts).
- **FR-007**: System MUST support world-space rendering integrated with camera/viewport state when an active camera is available.
- **FR-008**: System MUST support screen-space rendering that is not affected by camera transforms when explicitly marked as screen-space.
- **FR-009**: System MUST reject invalid renderable definitions and patches according to documented validation rules; rejected operations MUST be atomic and produce stable errors. Draw-time unavailability of a valid image source MUST be skipped and recorded as documented, not treated as invalid input.
- **FR-010**: System MUST expose frozen, bounded rendering diagnostics and operation/failure records as documented.
- **FR-011**: Rendering reads/diagnostics MUST be observational and MUST NOT mutate simulation state.
- **FR-012**: System MUST preserve engine lifecycle behavior and subsystem separation; rendering MUST NOT directly couple to input, physics simulation, or network.
- **FR-013**: System MUST handle renderer initialization, resize, and disposal failures with actionable stable errors.
- **FR-014**: System MUST not add runtime dependencies and MUST be testable in headless Docker environments using deterministic fakes.
- **FR-015**: `engine.info` public contract MUST remain unchanged unless explicitly specified by additive contract; rendering diagnostics MUST be exposed through documented rendering/engine diagnostics surfaces.
- **FR-016**: System MUST define draw eligibility as live, visible, drawable renderables; viewport/frustum culling is out of scope for this increment.
- **FR-017**: System MUST support optional renderable names that are trimmed, non-empty, and unique among live renderables; duplicate names MUST reject atomically, unnamed submissions MUST remain distinct, and manager-assigned identities MUST never be reused.
- **FR-018**: System MUST support atomic update requests for mutable placement, ordering, visibility, space, and type-specific visual/source fields; identity fields MUST be immutable; unknown fields MUST reject atomically; successful updates MUST return a fresh frozen snapshot.
- **FR-019**: System MUST accept `IMAGE` sources only as an owned asset handle, a positive integer asset id, or a non-empty string asset name; invalid source shapes MUST reject atomically at submission/update, while valid but unavailable sources MUST skip at draw time with diagnostics.
- **FR-020**: System MUST reject explicit resize requests with zero or negative dimensions atomically with a stable error and MUST retain existing dimensions.

### Key Entities *(include if feature involves data)*

- **RendererBackend**: Abstraction responsible for frame preparation, draw operations, resize, and disposal.
- **RenderManager/RenderSystem**: Manager-owned subsystem that accepts renderables, orders them, and coordinates backend draw calls.
- **Renderable**: Documented 2D draw instruction/entity with a manager-assigned identity, optional unique name, opaque owner, type, transform/placement, style/source, visibility, space (world/screen), and ordering metadata.
- **RenderFramePlan**: Internal per-frame deterministic plan/context used for eligibility, ordering, camera resolution, and draw commands.
- **RenderDiagnosticsSnapshot**: Frozen, bounded operational/read model for rendering state and failures.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In deterministic tests, 100% of frames follow documented render ordering and draw-eligibility rules and produce identical draw ordering for identical inputs.
- **SC-002**: Rendering backend abstraction allows Canvas2D backend to pass all rendering contract tests without game logic changes.
- **SC-003**: Invalid rendering operations—including invalid renderables, duplicate names, invalid update fields, unsupported image sources, and invalid resizes—are rejected atomically with 100% stable error code/phase/field behavior as documented.
- **SC-004**: Rendering diagnostics are frozen and observational across 10,000 repeated reads with no mutation of render state.
- **SC-005**: Existing engine lifecycle and previously implemented subsystem tests pass with no regressions after rendering integration.
- **SC-006**: Rendering subsystem operates with zero runtime dependencies and validates in Docker-only test runs.

## Assumptions

- The feature extends the existing renderer abstraction (`Renderer`/`Canvas2DRenderer`) rather than replacing engine lifecycle ownership.
- The first increment targets 2D Canvas rendering; WebGL/WebGPU backends remain future extensions.
- Renderables are submitted through explicit API calls during update/render preparation; no hidden DOM/canvas mutation outside renderer backend.
- Camera-aware rendering integrates with existing Camera/Transform data by read-only observation; camera absence falls back to identity transform.
- Draw eligibility is limited to live, visible, drawable renderables; no viewport/frustum culling is included in this increment.
- An `IMAGE` source is valid only as an owned asset handle, a positive integer asset id, or a non-empty string asset name; valid but missing, unloaded, released, or destroyed references skip at draw time and increment skipped diagnostics.
- Optional renderable names are trimmed, non-empty, and unique among live renderables; unnamed renderables are distinct and identities are never reused.
- Update requests may change mutable placement, ordering, visibility, space, and type-specific visual/source fields; identity fields are immutable; unknown fields are rejected atomically; successful updates return a fresh frozen snapshot.
- Explicit resize requests with non-positive dimensions are rejected atomically and leave existing dimensions unchanged.
- Advanced features such as batching optimization, shaders, post-processing, 3D, lighting, and particle systems are out of scope unless later specified.
- Existing scene `onRender`/engine `setRenderHook` behavior remains supported; new rendering API composes with it per contract.
