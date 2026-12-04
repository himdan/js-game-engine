# Implementation Plan: Rendering

**Branch**: `010-rendering` | **Date**: 2026-12-01 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/010-rendering/spec.md`

## Summary

Add an optional, dependency-free 2D rendering subsystem that extends the existing renderer backend abstraction. Introduce a `RenderManager` that owns renderable registration, ordering, eligibility, camera-aware world/screen draw planning, and frozen diagnostics. Keep `Renderer`/`Canvas2DRenderer` as backend primitives, integrate with engine lifecycle and existing render hooks without breaking them, and preserve `engine.info`.

The refined contract resolves the open analysis findings: invalid definitions and patches are rejected atomically; only draw-time unavailability of a valid image source is skipped; draw eligibility means live + visible + drawable with no viewport culling; `IMAGE` sources are limited to owned asset handles, positive integer asset ids, or non-empty asset names; optional names are trimmed and unique among live renderables; update patches have explicit mutable/immutable fields; and non-positive resize requests are rejected atomically.

## Technical Context

**Language/Version**: Native JavaScript ES modules, dependency-free, matching existing engine core.  
**Primary Dependencies**: None. Built-in `node:test` and `node:perf_hooks` in tests only.  
**Storage**: In-memory manager-owned renderable registry, frame/command caches, and diagnostics; no persistence.  
**Testing**: Docker Compose `engine-tests`; `node:test` unit/integration/soak suites; no npm install.  
**Target Platform**: Modern browsers supporting ES modules; headless Node.js in Docker for validation.  
**Project Type**: Optional subsystem in a browser-focused JavaScript engine library.  
**Performance Goals**: Deterministic frame ordering and eligibility; 10,000 diagnostics reads observational; bounded renderable submission and stable ordering for typical 2D scenes; no measurable regression in existing engine tests.  
**Constraints**: Zero runtime dependencies; no DOM mutation outside renderer/backend surface resolution; no network/wall-clock coupling in render state; immutable manager-owned snapshots; atomic validation and patch application; explicit disposal; Docker-only validation; exact reuse of the 006 camera projection formula.  
**Scale/Scope**: 2D Canvas backend first. Support `RECTANGLE`, `CIRCLE`, `IMAGE`, and `TEXT`; deterministic `layer`/`zIndex`/insertion ordering; world/screen spaces; optional unique names; handle/id/name image sources; frozen diagnostics. Exclude viewport culling, batching optimizations, shaders, post-processing, 3D, lighting, particles, and editor tooling.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / Constraint | Assessment | Evidence |
|---|---|---|
| Native Web Technologies First | PASS | Plain ES modules; Canvas2D initial backend; no runtime deps. |
| Modular Architecture and Separation of Concerns | PASS | Rendering logic in `src/render/*` and backend in `src/renderer/*`; engine only wires lifecycle/frame. |
| Component-Based Game Architecture | PASS | Renderables reference opaque owners/entities; no game-specific inheritance. |
| Rendering Backend Independence | PASS | `Renderer` abstraction extended with primitive draw methods; game logic uses the render manager contract, not Canvas APIs. |
| Performance and Resource Efficiency | PASS | Deterministic ordering, bounded caches, explicit disposal, no per-read mutation. |
| Extensibility and Reusability | PASS | Additive contracts; backend-specific features isolated; future WebGL/WebGPU possible. |
| Testability and Software Quality | PASS | Fake renderer/backend, deterministic command capture, stable errors, Docker tests. |
| Developer Experience and Documentation | PASS | Defaults, source formats, patch fields, resize behavior, and public APIs documented in data-model/contracts. |
| Browser Compatibility and Platform Independence | PASS | Browser API isolated to Canvas2D backend/document lookup. |
| Incremental and Evidence-Based Development | PASS | Spec-first; extends existing renderer behavior; tests-first; analysis findings resolved before design. |
| ADR Governance | PASS | Significant architecture decisions are recorded in `docs/adr/0010-rendering-architecture.md` with context, decision, alternatives considered, and consequences. |
| Architecture Constraints 1-7 | PASS | Runtime independent of tooling; game logic independent of backend; explicit lifecycle; no public internal leakage. |

**Phase 0 gate result**: PASS.  
**Phase 1 re-check result**: PASS - design keeps backend abstraction, documents all refined contracts, records significant architecture decisions in `docs/adr/0010-rendering-architecture.md`, and does not couple game logic to canvas APIs.

## Project Structure

### Documentation (this feature)

```text
specs/010-rendering/
├── plan.md              # This file (/speckit.plan output)
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── checklists/
│   └── requirements.md
├── contracts/
│   ├── rendering-api.md
│   ├── renderables.md
│   ├── diagnostics.md
│   ├── errors.md
│   ├── engine-integration.md
│   └── testability.md
└── tasks.md             # Phase 2 output (/speckit.tasks)
```

### Architectural Decision Records

```text
docs/
└── adr/
    └── 0010-rendering-architecture.md  # Rendering subsystem architecture decision
```

### Source Code (repository root)

```text
src/
├── render/
│   ├── config.js              # RenderManagerState, RenderSpace, RenderableType, defaults
│   ├── Renderable.js          # Internal record/snapshot helpers
│   ├── RenderValidation.js    # Validation, normalization, target and source resolution
│   ├── RenderMath.js          # Deterministic ordering, eligibility, camera projection helpers
│   ├── RenderDiagnostics.js   # Frozen diagnostics/operation/failure snapshots
│   └── RenderManager.js       # Registry, submission, frame planning, lifecycle
├── renderer/
│   ├── Renderer.js            # Extended backend abstraction
│   └── Canvas2DRenderer.js    # Canvas2D primitive implementation
├── errors/
│   └── RenderError.js         # Stable render error vocabulary
├── engine/
│   ├── Engine.js              # attachRender/render getter, resize and lifecycle wiring
│   └── GameLoop.js            # Render manager frame coordination
└── index.js                   # Public render exports

tests/
├── fakes/
│   └── render-fixtures.js
├── unit/
│   ├── render.test.js
│   ├── render-validation.test.js
│   ├── render-math.test.js
│   ├── render-errors.test.js
│   └── diagnostics-render.test.js
└── integration/
    ├── render-engine.test.js
    ├── render-camera.test.js
    └── render-soak.test.js

examples/
└── render-demo/
    ├── index.html
    └── main.js
```

**Structure Decision**: Add `src/render/` for manager-owned submission/ordering/diagnostics, keep `src/renderer/` as backend primitive implementations, extend engine/loop minimally for lifecycle and frame coordination, and add public exports in `src/index.js`. No runtime deps.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|---|
| None | No constitutional violation identified. | N/A |
