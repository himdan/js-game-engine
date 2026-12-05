# Game Engine — Development Roadmap

**Project:** JavaScript / HTML5 / CSS3 Game Engine
**Document:** `roadmap.md`
**Status:** Active
**Version:** 1.1

---

## 1. Vision

Build a modular, extensible, browser-native 2D game engine using JavaScript, HTML5, and CSS3.

The engine should provide developers with the fundamental tools needed to create interactive 2D games without depending on heavyweight third-party game frameworks.

The engine should prioritize:

- Simplicity and developer experience.
- Modular architecture.
- Performance and rendering efficiency.
- Extensibility through plugins and components.
- Browser compatibility.
- Testability and maintainability.
- Clear separation between engine core and game logic.

## 2. Project Objectives

1. Build a lightweight and modular game engine.
2. Implement a reliable real-time game loop.
3. Provide a flexible rendering system.
4. Support scene and entity management.
5. Implement an extensible component architecture.
6. Provide collision detection and physics capabilities.
7. Support keyboard, mouse, and touch input.
8. Integrate audio management.
9. Provide asset loading and resource management.
10. Eventually provide developer tools and a visual editor.

## 3. Architectural Principles

The following principles govern all development decisions.

### 3.1 Modularity

Each engine subsystem must have a clearly defined responsibility.

### 3.2 Separation of Concerns

The engine core must remain independent of individual game implementations.

### 3.3 Extensibility

New functionality should be implementable through modules, plugins, or components without modifying unrelated core subsystems.

### 3.4 Browser Native

Use browser technologies and native APIs whenever appropriate.

### 3.5 Performance

Avoid unnecessary allocations, excessive DOM manipulation, and expensive operations in the rendering loop.

### 3.6 Testability

Core modules must be independently testable.

### 3.7 API Stability

Public APIs should be documented and changes should be managed through explicit versioning.

### 3.8 Zero Runtime Dependencies

The core engine must not add runtime package dependencies. Development and validation use Docker and built-in Node/browser capabilities.

---

# 4. Development Roadmap

## Phase 0 — Project Foundation

**Priority:** P0
**Status:** ◐ Partial
**Objective:** Establish the project structure and development standards.

### Features

- Repository initialization. ✅
- JavaScript module system. ✅
- Development environment. ✅ (Docker + Node scripts)
- Build and bundling configuration. ✅ (copy-based `npm run build`; no bundler required for ES modules)
- Unit testing infrastructure. ✅ (`node:test`, Docker)
- Code quality and linting. ✅ (`npm run lint`)
- Documentation structure. ✅ (README, specs, ADRs)
- CI pipeline. ✅ (GitHub Actions)

### Deliverables

- Working development environment. ✅
- Initial project structure. ✅
- Automated tests. ✅
- CI pipeline. ✅
- Architecture documentation. ✅

### Milestone

`M0 — Project Foundation Ready` — **Complete after 011 validation**

---

## Phase 1 — Engine Core

**Priority:** P0
**Status:** ◐ Partial
**Objective:** Implement the fundamental runtime infrastructure.

### Features

- Engine initialization. ✅
- Game lifecycle management. ✅
- Game loop. ✅
- Time management. ✅
- Delta time calculation. ✅
- Update cycle. ✅
- Render cycle. ✅
- Engine configuration. ✅
- Basic error handling. ✅
- Centralized event system. ☐ (planned `specs/012-event-system`)

### Expected Architecture

- Engine ✅
- GameLoop ✅
- Time / Clock / TimeService ✅
- EventManager ☐
- EngineConfig ✅

### Deliverables

- Engine can initialize and start. ✅
- Stable update/render cycle. ✅
- Lifecycle management. ✅
- Basic event communication. ☐

### Milestone

`M1 — Core Runtime Operational` — **Partial (missing EventManager)**

---

## Phase 2 — Rendering Engine

**Priority:** P0
**Status:** ◐ Partial
**Objective:** Implement the visual rendering infrastructure.

### Features

- Renderer abstraction. ✅
- HTML5 Canvas 2D renderer. ✅
- Rendering context management. ✅
- Coordinate system. ✅
- Position and transformation management. ◐ (world/screen position; per-renderable scale/rotation planned)
- Sprite rendering. ◐ (image drawing exists; sprite frames planned)
- Image textures. ◐ (image source draw; texture atlas not in scope)
- Transparency and opacity. ☐ (planned `specs/013-rendering-extensions`)
- Scaling and rotation. ☐ (planned `specs/013-rendering-extensions`)
- Z-index and rendering order. ✅
- Basic camera support. ✅

### Future Extensions

- WebGL renderer.
- WebGPU renderer.
- Shader support.
- Particle rendering.

### Deliverables

- Render basic geometric shapes. ✅
- Render images and sprites. ◐
- Support transformations. ◐
- Render multiple objects. ✅
- Basic camera movement. ✅

### Milestone

`M2 — Rendering System Operational` — **Partial**

---

## Phase 3 — Scene and Entity Management

**Priority:** P0
**Status:** ◐ Partial
**Objective:** Introduce structured game-world management.

### Features

- Scene management. ✅
- Scene lifecycle. ✅
- Scene transitions. ✅
- Entity management. ✅
- Entity lifecycle. ✅
- Component architecture. ✅
- Transform component. ✅
- Parent-child relationships. ✅
- Hierarchical transformations. ✅
- Object activation and deactivation. ☐ (planned `specs/014-entity-activation`)
- Entity destruction. ✅

### Expected Architecture

- SceneManager ✅
- Scene ✅
- Entity ✅
- Component (named component model) ✅
- Transform ✅
- EntityManager ✅

### Deliverables

- Create and manage entities. ✅
- Attach components to entities. ✅
- Organize entities into scenes. ✅
- Switch between scenes. ✅
- Manage hierarchical objects. ✅

### Milestone

`M3 — Scene Management Operational` — **Partial (missing entity activation)**

---

## Phase 4 — Input Management

**Priority:** P1
**Status:** ✅ Complete
**Objective:** Provide unified user-input handling.

### Features

- Keyboard input. ✅
- Mouse input. ✅
- Mouse movement. ✅
- Mouse buttons. ✅
- Touch input. ✅
- Pointer events. ✅
- Input action mapping. ✅
- Input state management. ✅
- Input event abstraction. ✅

### Deliverables

- Unified input API. ✅
- Configurable input mappings. ✅
- Support desktop and mobile browsers. ◐ (API/tests present; browser/mobile matrix planned in 023)

### Milestone

`M4 — Input System Operational` — **Complete**

---

## Phase 5 — Collision Detection and Physics

**Priority:** P1
**Status:** ◐ Partial
**Objective:** Introduce physical interactions between game objects.

### Features

- Bounding box collision. ✅
- Circle collision. ✅
- Point collision. ☐ (planned `specs/015-physics-extensions`)
- Collision layers. ☐
- Collision filtering. ☐
- Trigger areas. ☐
- Collision events. ☐
- Basic rigid bodies. ✅
- Velocity and acceleration. ◐ (velocity ✅; acceleration planned)
- Gravity. ☐
- Friction. ☐
- Basic impulse resolution. ✅

### Future Extensions

- Polygon collision.
- Spatial partitioning.
- Broad-phase collision detection.
- Continuous collision detection.
- Advanced physics integration.

### Deliverables

- Detect collisions. ✅
- Respond to collisions. ✅
- Implement basic physical movement. ◐
- Support trigger zones. ☐

### Milestone

`M5 — Collision and Physics Operational` — **Partial**

---

## Phase 6 — Asset and Resource Management

**Priority:** P1
**Status:** ◐ Partial
**Objective:** Provide centralized management of game resources.

### Features

- Asset loading. ◐ (identity/state machine; real loaders planned)
- Image loading. ☐ (planned `specs/016-asset-loaders`)
- Audio loading. ☐
- JSON resource loading. ☐
- Resource caching. ☐
- Resource identification. ✅
- Loading progress. ☐
- Loading error handling. ✅
- Resource unloading. ✅
- Asset dependency management. ☐

### Deliverables

- Centralized asset manager. ✅
- Asynchronous resource loading. ☐
- Resource caching. ☐
- Loading-state management. ◐

### Milestone

`M6 — Asset Management Operational` — **Partial**

---

## Phase 7 — Audio System

**Priority:** P2
**Status:** ☐ Not started
**Objective:** Implement game audio capabilities.

### Planned Feature

- `specs/018-audio-system`

### Milestone

`M7 — Audio System Operational` — **Not started**

---

## Phase 8 — Animation System

**Priority:** P2
**Status:** ☐ Not started
**Objective:** Provide reusable animation capabilities.

### Planned Feature

- `specs/019-animation-system`

### Milestone

`M8 — Animation System Operational` — **Not started**

---

## Phase 9 — Camera and Advanced Rendering

**Priority:** P2
**Status:** ◐ Partial
**Objective:** Improve rendering capabilities for larger and more complex games.

### Features

- Camera abstraction. ✅
- Camera movement. ✅
- Camera zoom. ✅
- Camera rotation. ✅
- Viewport management. ✅
- World-to-screen transformation. ✅
- Multiple cameras. ✅
- Layer-based rendering. ✅
- Parallax scrolling. ☐ (planned `specs/020-advanced-rendering`)
- Render optimization. ☐ (planned opt-in culling)

### Milestone

`M9 — Advanced Rendering Operational` — **Partial**

---

## Phase 10 — Developer Tools

**Priority:** P2
**Status:** ☐ Not started
**Objective:** Improve the game development experience.

### Planned Feature

- `specs/021-developer-tools`

### Milestone

`M10 — Developer Tools Available` — **Not started**

---

## Phase 11 — Visual Game Editor

**Priority:** P3
**Status:** ☐ Not started
**Objective:** Introduce a graphical environment for game development.

### Planned Feature

- `specs/022-visual-editor`

### Milestone

`M11 — Visual Editor MVP` — **Not started**

---

## Phase 12 — Optimization and Production Readiness

**Priority:** P1
**Status:** ◐ Partial
**Objective:** Prepare the engine for real-world usage.

### Features

- Memory optimization. ◐ (bounded diagnostics/frozen snapshots; profiling planned)
- Rendering optimization. ☐
- Performance profiling. ☐ (planned `specs/023-production-readiness`)
- Resource lifecycle improvements. ◐
- Browser compatibility testing. ☐
- Mobile compatibility. ☐
- API documentation. ◐ (README/spec contracts; reference docs planned)
- Integration testing. ✅
- Example games. ◐ (subsystem demos; integrated MVP game planned `specs/017-mvp-game`)
- Production build configuration. ✅
- Semantic versioning. ☐

### Milestone

`M12 — First Stable Release (1.0.0)` — **Not started**

---

# 5. MVP Definition

The first usable version of the engine should focus on the following capabilities:

| Capability | Roadmap | Current |
|---|---|---|
| Engine initialization | Required | ✅ |
| Game loop | Required | ✅ |
| Canvas 2D rendering | Required | ✅ |
| Basic shapes | Required | ✅ |
| Sprite rendering | Required | ◐ |
| Scene management | Required | ✅ |
| Entity management | Required | ✅ |
| Component architecture | Required | ✅ |
| Transform management | Required | ✅ |
| Keyboard input | Required | ✅ |
| Mouse input | Required | ✅ |
| Basic collision detection | Required | ✅ |
| Asset loading | Required | ◐ |
| Audio | Later | ☐ |
| Advanced physics | Later | ◐ |
| Visual editor | Later | ☐ |
| WebGL/WebGPU | Later | ☐ |

**MVP milestone:** A developer must be able to create a small playable 2D game using the engine. This remains **not complete** until `specs/017-mvp-game` is implemented and validated.

# 6. Feature Priority Definitions

- **P0:** Essential for the first functional engine.
- **P1:** Important for the first usable release.
- **P2:** Advanced capabilities.
- **P3:** Optional tooling and long-term enhancements.

# 7. Dependencies and Development Order

The implementation must respect the following dependencies:

1. Project Foundation → Engine Core.
2. Engine Core → Rendering Engine.
3. Engine Core → Scene Management.
4. Rendering Engine → Scene Rendering.
5. Scene Management → Entity and Component System.
6. Engine Core → Input Management.
7. Entity System → Collision Detection.
8. Asset Management → Sprite and Audio Resources.
9. Rendering Engine → Animation System.
10. Rendering Engine → Camera System.
11. Engine Core → Developer Tools.
12. Scene Management and Asset Management → Visual Editor.

Dependencies should be validated during feature planning.

# 8. Quality Gates

Every feature must satisfy the following conditions before being considered complete:

- Functional requirements are implemented.
- Unit tests are provided.
- Integration tests are added where necessary.
- No critical regressions are introduced.
- Public APIs are documented.
- Architecture constraints are respected.
- Performance impact is evaluated.
- Acceptance criteria are satisfied.
- Validation runs in Docker through project scripts.

# 9. Spec Kit Integration

This roadmap is the high-level planning document for GitHub Spec Kit.

Each development feature must follow the specification-driven workflow.

### Required workflow

1. `/speckit.specify` — Define feature requirements.
2. `/speckit.clarify` — Resolve ambiguities.
3. `/speckit.plan` — Define technical implementation.
4. `/speckit.tasks` — Generate implementation tasks.
5. `/speckit.analyze` — Analyze consistency and dependencies.
6. `/speckit.implement` — Implement the feature.

### Specification organization

Each feature should have its own specification and implementation plan.

## Traceability Matrix

| Phase | Milestone | Status | Implemented / Planned Spec | Notes |
|---|---|---|---|---|
| 0 | M0 Foundation | ◐ | `specs/011-foundation-quality` | Lint/build/CI/ADRs/roadmap alignment. |
| 1 | M1 Core Runtime | ◐ | `specs/001-engine-core-lifecycle`, `specs/012-event-system` | 001 complete; EventManager planned. |
| 2 | M2 Rendering | ◐ | `specs/010-rendering`, `specs/013-rendering-extensions` | 010 complete; opacity/scale/rotation/sprite frames planned. |
| 3 | M3 Scene/Entity | ◐ | `specs/003-scene-management`, `specs/004-entity-component-system`, `specs/005-transform-management`, `specs/014-entity-activation` | Activation planned. |
| 4 | M4 Input | ✅ | `specs/002-input-system` | Complete. |
| 5 | M5 Physics | ◐ | `specs/008-physics-collision`, `specs/009-physics-response`, `specs/015-physics-extensions` | Point/layers/triggers/events/gravity/friction/acceleration planned. |
| 6 | M6 Assets | ◐ | `specs/007-asset-loading`, `specs/016-asset-loaders` | Real loaders/progress/cache/deps planned. |
| 7 | M7 Audio | ☐ | `specs/018-audio-system` | Not started. |
| 8 | M8 Animation | ☐ | `specs/019-animation-system` | Not started. |
| 9 | M9 Advanced Rendering | ◐ | `specs/006-camera-viewport`, `specs/020-advanced-rendering` | Camera complete; parallax/culling planned. |
| 10 | M10 Developer Tools | ☐ | `specs/021-developer-tools` | Not started. |
| 11 | M11 Visual Editor | ☐ | `specs/022-visual-editor` | Not started. |
| 12 | M12 Production | ◐ | `specs/011-foundation-quality`, `specs/017-mvp-game`, `specs/023-production-readiness` | MVP game and release readiness planned. |

# 10. Roadmap Governance

This document is the single source of truth for the high-level project roadmap.

Rules:

1. Do not implement major features outside the roadmap without reviewing their impact.
2. Update the roadmap when milestones or architectural priorities change.
3. Do not mark a milestone complete until its acceptance criteria are satisfied.
4. Keep individual feature specifications aligned with this document.
5. Record major architectural decisions separately in Architecture Decision Records (ADRs).
6. Revisit priorities when technical discoveries require changes.
7. Do not claim MVP complete until an integrated playable demo is validated.

## 11. Current Project Status

**Current phase:** Phase 1-6 and 9 partial alignment; Phase 0 quality gates being finalized in `011-foundation-quality`.

**Completed milestones:** M4 Input. M0 is implementation-complete pending final validation of `011-foundation-quality`.

**Partially complete milestones:** M0, M1, M2, M3, M5, M6, M9, M12.

**Not started milestones:** M7, M8, M10, M11.

**Active milestone:** `M0 — Project Foundation Ready` and roadmap-aligned feature planning for remaining gaps.

**Next objective:** Complete `011-foundation-quality` validation, then implement `012-event-system` (M1 gap), followed by `013-rendering-extensions`, `014-entity-activation`, `015-physics-extensions`, `016-asset-loaders`, and `017-mvp-game`.

---

**End of Roadmap**
