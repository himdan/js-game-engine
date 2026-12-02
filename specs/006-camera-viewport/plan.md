# Implementation Plan: Camera and Viewport

**Branch**: `006-camera-viewport` | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/006-camera-viewport/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command; its definition describes the execution workflow.

## Summary

Add a dependency-free orthographic 2D camera layer that registers opaque camera records, selects
one active camera, applies optional axis-aligned world bounds, and resolves frozen screen and
world point snapshots from point-like inputs. Camera math is pure and on demand; the manager maps
engine lifecycle and entity destruction through narrow observer hooks, publishes frozen
diagnostics, and never renders, reads a clock, touches the DOM or imports another subsystem.

## Technical Context

**Language/Version**: JavaScript ECMAScript modules running on Node.js 20+ inside Docker

**Primary Dependencies**: None; Node.js built-in `node:test` only for tests

**Storage**: In-memory ordered registry keyed by camera identity; no persistence

**Testing**: `node --test --test-concurrency=1 tests/unit tests/integration` through `engine-tests`

**Target Platform**: Browser-capable JavaScript runtime; validation uses the existing Docker Compose services

**Project Type**: Dependency-free JavaScript engine library with browser demos

**Performance Goals**: With 1,000 cameras, 1,000 updates and 10,000 projection or inversion reads, mean point read below 0.167 ms without a rendering surface

**Constraints**: No runtime dependencies, no npm install step, no browser or wall-clock dependency in core behavior, no renderer/input/asset/scene/transform/clock imports in camera modules, no matrix, no game-specific behavior

**Scale/Scope**: 1,000 cameras, 10,000 point reads, 100 pause/resume/stop/visibility cycles, one camera manager attached per engine, one active camera at a time

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Ratified requirement | Status | Evidence |
|---|---|---|
| Principle 1 — Native Web Technologies First | Pass | Native ES modules only; no package dependency or another game engine; the browser demo uses the existing Canvas 2D engine surface while camera core uses no platform API |
| Principle 2 — Modular Architecture and Separation of Concerns | Pass | `src/camera/` is an independent subsystem with explicit contracts in `contracts/`; no circular dependency with renderer, scene, input, physics, asset or transform modules |
| Principle 3 — Component-Based Game Architecture | Pass | Cameras use stable entity identities or opaque objects without defining game-specific components or inheritance; camera math stays decoupled from rendering, physics and input |
| Principle 4 — Rendering Backend Independence | Pass | Camera modules import no renderer, canvas or draw call; callers receive frozen point data that any backend can consume |
| Principle 5 — Performance and Resource Efficiency | Pass | Projection and inversion are O(1) and on demand, diagnostics stay bounded, disposal is explicit, and the soak test measures 10,000 point reads against the 0.167 ms mean threshold |
| Principle 6 — Extensibility and Reusability | Pass | Public API is documented in `contracts/camera-api.md`; the manager is attachable to any engine and contains no game-specific behavior; extension points have explicit contracts |
| Principle 7 — Testability and Software Quality | Pass | Unit, integration and soak tests use `node:test`, deterministic fakes and injected inputs; the API exposes no clock, random source, DOM or network dependency |
| Principle 8 — Developer Experience and Documentation | Pass | Consistent `attachCameras()` naming, documented defaults, diagnostic errors, `README.md`, `quickstart.md` and a browser demo demonstrate real usage |
| Principle 9 — Browser Compatibility and Platform Independence | Pass | Core behavior uses no DOM or user-agent assumptions; engine visibility changes use the existing platform abstraction; unsupported behavior is expressed through stable errors |
| Principle 10 — Incremental and Evidence-Based Development | Pass | The full `006` spec chain precedes implementation; ADRs are recorded in `research.md`; acceptance criteria and final validation gates are explicit |
| Architecture Constraint 1 — Runtime independent of editor tooling | Pass | No editor imports or tooling surfaces are introduced |
| Architecture Constraint 2 — Game logic independent of renderer implementations | Pass | Camera results are plain frozen points; no renderer context is required |
| Architecture Constraint 3 — Defined interfaces | Pass | Contracts define API, point math, bounds, errors, engine mapping, diagnostics and testability |
| Architecture Constraint 4 — Explicit lifecycle | Pass | `CameraManagerState`, engine mapping and observer unlink behavior are explicit |
| Architecture Constraint 5 — Async asset loading non-blocking | Pass | No asset loading is introduced or blocked |
| Architecture Constraint 6 — Independent subsystem configuration | Pass | The camera manager uses no shared engine configuration or platform access |
| Architecture Constraint 7 — Internal details do not leak | Pass | Only opaque identities, frozen points and frozen diagnostics are exposed; maps, records and cached state stay private |
| Governance — Specification-Driven Development | Pass | Constitution → spec → clarify → plan → tasks → analyze → implement is being followed |
| Governance — Architectural Decision Records | Pass | `research.md` records eleven ADRs with context, decision, alternatives and consequences |
| Governance — Quality Gate | Pass | Implementation must match the approved spec, include automated tests and documented interfaces, and validate every acceptance criterion before completion |
| Governance — Compliance Review | Pass | This table is the increment compliance review; final evidence is recorded by the polish and validation tasks |

No constitution violations were found; no deviation requires a new exception beyond the ADRs in `research.md`. Complexity tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/006-camera-viewport/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
src/
├── camera/
│   ├── config.js                     # CameraState, CameraManagerState, defaults
│   ├── Camera.js                     # opaque record and internal values
│   ├── CameraMath.js                 # validation, point math, bounds clamp, frozen snapshots
│   ├── CameraDiagnostics.js          # frozen snapshot builders
│   └── CameraManager.js              # registry, active selection, queries, lifecycle, diagnostics
├── engine/
│   └── Engine.js                     # attachCameras(), lifecycle mapping, observer wiring
├── entity/
│   └── EntityManager.js              # optional camera observer notifications
├── errors/
│   └── CameraError.js                # stable error codes and shape
└── index.js                          # public camera exports

tests/
├── fakes/
│   ├── FakeCameraObserver.js         # controlled entity destruction notifications
│   └── FakeEntitySink.js             # extended with camera observer wiring
├── unit/
│   ├── cameras.test.js
│   ├── camera-math.test.js
│   ├── camera-bounds.test.js
│   ├── camera-errors.test.js
│   ├── camera-lifecycle.test.js
│   └── diagnostics-camera.test.js
└── integration/
    ├── camera-entity.test.js
    ├── camera-engine.test.js
    ├── camera-diagnostics.test.js
    └── camera-soak.test.js

examples/
└── camera-demo/
    ├── index.html
    └── main.js
```

**Structure Decision**: Use the existing single-project layout. Camera code lives under
`src/camera/`, its error surface under `src/errors/CameraError.js`, and tests under the
existing `tests/unit/`, `tests/integration/` and `tests/fakes/` directories. The browser demo
uses only the public API from `src/index.js`. No new runtime dependency, package script or
Compose service is added.

## Implementation Approach

1. Validate point, rotation, zoom, viewport and bounds inputs in `CameraMath` before any registry,
   active-selection or bounds mutation.
2. Store one `Camera` per registered entity or supplied identity in an ordered map; keep the camera
   values private and expose only identity and state on the handle.
3. Auto-activate the first registered camera; explicit selection replaces it, clearing is allowed,
   and destroying the active camera activates the first remaining camera in registration order.
4. Resolve projection and inversion on demand from the chosen camera's center, rotation, zoom and
   viewport size using the formulas in `contracts/math.md`; return newly frozen point snapshots.
5. Apply optional bounds by clamping the stored camera center whenever position, zoom, viewport or
   bounds change, ignoring rotation as clarified; a viewport larger than the bounds is centered.
6. Notify the attached camera manager from `EntityManager.destroyEntity()` and
   `EntityManager.dispose()` through a narrow observer hook; keep that hook optional so existing
   entity-only and transform-only usage is unchanged.
7. Map engine lifecycle to `attach()`, `suspend()`, `resume()` and `dispose()` without adding any
   game loop callback or frame timing; disposal order becomes scenes → entities → transforms →
   cameras → renderer → input.
8. Build diagnostics from canonical fields, cache until an observable change, and keep them
   readable after disposal.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| None | — | — |
