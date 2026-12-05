# Feature Specification: MVP Game

**Feature Branch**: `017-mvp-game`
**Created**: 2026-12-03
**Status**: Draft
**Input**: User description: "Integrated playable 2D demo under examples/mvp-game/ proving MVP using Engine + Scene + Entity/components + Transform + Input + Camera + Asset + Physics + Render public APIs only; controls documented; deterministic behavior for tests where possible; no new core coupling."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Play the Integrated Demo (Priority: P1)

A developer opens the MVP game example and plays a small 2D game: move an entity with keyboard/pointer input, collide with obstacles/triggers, see camera-followed rendering of shapes and sprites, and hear/observe documented game state changes. The demo uses only public engine APIs and ships no runtime dependencies.

**Why this priority**: The roadmap MVP milestone requires a developer to build and run a small playable 2D game with the engine.

**Independent Test**: Load the example in a browser or run its deterministic headless harness with fake capabilities; verify controls, scene setup, movement, collisions, and rendering commands through public APIs.

**Acceptance Scenarios**:

1. **Given** the example page, **When** controls are used, **Then** the player entity moves according to documented input mapping with no private API access.
2. **Given** obstacles and triggers in the scene, **When** the player reaches them, **Then** physics collision observations/events produce the documented gameplay response.
3. **Given** an active camera, **When** the player moves, **Then** world-space renderables follow the documented camera projection while UI overlays stay screen-fixed.
4. **Given** asset loading, **When** the demo initializes, **Then** images/assets resolve through injected capabilities and the demo reaches a ready state.

---

### User Story 2 - Understand and Reproduce the Demo (Priority: P1)

A developer can read the controls and architecture in the example documentation and reproduce deterministic behavior in tests by supplying a fixed step delta and fake input/asset capabilities.

**Why this priority**: Deterministic headless validation is required by the project's Docker-only test strategy.

**Independent Test**: Run the demo's headless harness with scripted input frames and assert identical state/render output across repeated runs.

**Acceptance Scenarios**:

1. **Given** fixed deltas and scripted input frames, **When** the harness runs twice, **Then** entity state, collision observations, and render commands are identical.
2. **Given** the example README section, **When** read, **Then** controls, assets, and public API boundaries are documented.
3. **Given** no browser capabilities, **When** the headless harness runs, **Then** fake capabilities supply equivalent behavior without modifying core code.

---

### User Story 3 - No Core Coupling and Compatibility (Priority: P2)

A developer verifies that the demo introduces no changes to core modules, no runtime dependencies, and no regressions in existing suites.

**Why this priority**: Examples must demonstrate the public API rather than drive engine design changes.

**Independent Test**: Inspect imports and diff scope, then run the full Docker test suite.

**Acceptance Scenarios**:

1. **Given** the demo source, **When** imports are inspected, **Then** only documented public exports from the package entry point are used.
2. **Given** the repository, **When** full Docker validation runs, **Then** all tests pass and no source files outside `examples/mvp-game/` were required for the feature.
3. **Given** `engine.info`, **When** demo runs, **Then** it remains unchanged.

### Edge Cases

- **Held keys and focus loss**: input state resets on blur to prevent stuck movement.
- **Touch/mouse fallback**: pointer controls map to the same actions as keyboard where documented.
- **Missing assets**: demo shows a documented fallback state instead of throwing.
- **Variable frame rates**: fixed-step accumulator keeps simulation deterministic; render interpolation is not required for MVP.
- **Pause/resume**: engine pause halts gameplay updates and shows documented overlay.
- **Collision at high speed**: no CCD; gameplay speeds are capped in the demo to remain within 008/009 behavior.
- **Disabled physics/render attach**: demo fails fast with a documented error rather than silently running empty.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a playable 2D demo under `examples/mvp-game/` using only public Engine, Scene, Entity/components, Transform, Input, Camera, Asset, Physics, and Render APIs.
- **FR-002**: Demo MUST document controls, gameplay goal, and required injected capabilities in the example documentation.
- **FR-003**: Demo MUST use fixed-delta deterministic stepping with scripted input for headless tests.
- **FR-004**: Demo MUST demonstrate input-driven movement, physics collision/trigger interaction, camera-followed world rendering, and screen-space UI.
- **FR-005**: Demo MUST use assets through the public asset API with fake capabilities in tests and browser capabilities in the example page.
- **FR-006**: Demo MUST NOT require changes to core source modules or add runtime dependencies.
- **FR-007**: Demo MUST keep `engine.info` unchanged and use only documented public surfaces.
- **FR-008**: Demo MUST handle missing assets, blur/focus loss, pause/resume, and disabled subsystems with documented behavior.
- **FR-009**: Demo MUST be testable in Docker with deterministic fixtures and no browser.
- **FR-010**: Full existing test suite MUST pass with no regressions.

### Key Entities *(include if feature involves data)*

- **DemoGameState**: Frozen-safe gameplay state (player id, score, status, level phase).
- **InputScript**: Ordered frames of documented actions for deterministic testing.
- **DemoSceneDefinition**: Public-API-built scene with entities, components, transforms, assets, and renderables.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A developer can start the example and complete the documented gameplay loop using only documented controls.
- **SC-002**: Two headless runs with identical input scripts and deltas produce byte-identical state/render command output.
- **SC-003**: Every imported symbol in the demo resolves to a documented public export; zero private module paths are used.
- **SC-004**: Full Docker suite passes with no core source changes and no runtime dependencies.
- **SC-005**: Missing-asset, blur, pause, and subsystem-absent edge cases behave as documented without uncaught errors.

## Assumptions

- Browser example serves static ES modules; no bundler is required.
- Headless validation uses the engine-tests container with fake capabilities and fake renderer/input.
- Gameplay is intentionally simple to keep the example readable and deterministic.
- Camera follow uses the documented 006 projection rules; no new camera behavior is introduced.

## Scope

**In scope**: `examples/mvp-game/` example page/script/documentation, deterministic test harness/fixtures, planning artifacts.

**Out of scope**: New core APIs, runtime dependencies, advanced graphics/audio, networking, persistence, editor integration, and changes to `engine.info`.
