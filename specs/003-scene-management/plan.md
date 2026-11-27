# Implementation Plan: Scene Management

**Branch**: `003-scene-management` | **Date**: 2026-11-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-scene-management/spec.md`

## Summary

Implement a dependency-free scene manager that owns a flat registry of opaque, named
scenes and keeps exactly one scene active. Switching exits the outgoing scene before
entering the incoming one, rolls back atomically if entry fails, and leaves the outgoing
scene suspended and reactivatable. The manager attaches to the existing engine lifecycle
and game loop, delivers at most one update and one render notification per frame to the
active scene only, rejects invalid and paused-time operations with stable errors, and
exposes read-only diagnostics. No game-specific scene, entity, component or rendering
backend behavior is introduced.

## Technical Context

**Language/Version**: JavaScript ES2022+ ES modules; Node.js 20+ inside the container;
modern browsers at runtime

**Primary Dependencies**: None at runtime. Tests use the built-in `node:test` runner; no
npm packages are added.

**Storage**: None persistent. Scene definitions and active-scene identity exist only in
memory for the lifetime of the manager; no save service or browser storage is introduced.

**Testing**: `node:test` unit and integration suites executed through
`docker compose run --rm engine-tests npm test`; deterministic behavior via injected scene
notifications and engine timing rather than wall-clock time or a real rendering surface.

**Target Platform**: Modern browsers supported by the existing engine core; the host
requires Docker Engine with the Compose plugin only.

**Project Type**: Browser game engine library, single project at the repository root.

**Performance Goals**: With 50 registered scenes, mean per-frame scene handoff stays under
0.167 ms over 10,000 frames at the 60 fps reference cadence; no per-frame allocation
growth in steady state.

**Constraints**: Zero runtime dependencies; no game-specific content or defaults; no
dependency on renderer internals, entities, components, physics or assets; one active
scene at every observable point; stable error codes with actionable messages and scene
names; all behavior verifiable without a browser or wall-clock time; Docker Compose is
the only supported validation environment.

**Scale/Scope**: 10–50 registered scenes, 1,000 consecutive switches, 100 pause/resume
cycles, 10,000 frames; one active scene; notification records bounded to the latest
attempt.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / constraint | Assessment | Evidence |
|---|---|---|
| 1 — Native Web Technologies First | Pass | Core JavaScript modules only; zero runtime dependencies; no external engine |
| 2 — Modular Architecture | Pass | Dedicated `src/scene/` modules behind contracts; no circular dependency with engine, input or renderer |
| 3 — Component-Based Architecture | Pass | Scenes are opaque containers; entities and components remain a separate increment |
| 4 — Rendering Backend Independence | Pass | Scene render notifications are backend-neutral and issued after `renderer.beginFrame`; scenes never touch a renderer context |
| 5 — Performance and Resource Efficiency | Pass | Map-based registry, single active lookup, bounded diagnostics, explicit disposal and a measurable soak test |
| 6 — Extensibility and Reusability | Pass | Scenes are externally supplied and named by developers; no genre defaults |
| 7 — Testability and Software Quality | Pass | Injected notifications and engine timing; deterministic unit/integration/soak suites |
| 8 — Developer Experience | Pass | Documented API, errors and diagnostics; browser demo using only the public surface |
| 9 — Browser Compatibility | Pass | No browser-specific APIs in scene logic; lifecycle follows existing platform abstractions |
| 10 — Incremental and Evidence-Based | Pass | Spec, clarifications, plan, ADR log and acceptance criteria precede implementation |
| Architecture constraint 1 (runtime independent of editor) | Pass | No editor tooling in this feature |
| Architecture constraint 2 (logic independent of renderer) | Pass | Scenes receive a frame handoff, not a rendering backend |
| Architecture constraint 3 (defined interfaces) | Pass | Contracts define scene API, lifecycle, errors, engine integration, diagnostics and testability |
| Architecture constraint 4 (explicit lifecycle) | Pass | Manager and scene states with terminal disposal and mapped engine lifecycle |
| Architecture constraint 5 (async loading) | Not applicable | No asset loading in this feature |
| Architecture constraint 6 (independent subsystem config) | Pass | Scenes are configured independently of engine and input configuration |
| Architecture constraint 7 (no internal leakage) | Pass | Only contract members are exported |

All gates pass; no violations require justification.

### Post-Design Re-Check

After Phase 1 design, all gates remain satisfied. The contracts stay within the public
surface assessed above; no runtime dependency, renderer coupling, entity ownership,
storage requirement or game-specific behavior was introduced. The frame-failure policy
keeps a failing scene contained without weakening engine-level runtime failure handling
for other phases. No complexity-tracking entries are required.

## Project Structure

### Documentation (this feature)

```text
specs/003-scene-management/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
│   ├── scene-api.md
│   ├── lifecycle.md
│   ├── errors.md
│   ├── engine-integration.md
│   ├── diagnostics.md
│   └── testability.md
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
src/
├── scene/
│   ├── Scene.js                # Named opaque scene with lifecycle state and notifications
│   ├── SceneManager.js         # Registry, active scene, transitions and frame handoff
│   ├── SceneDiagnostics.js     # Read-only observable state and latest transition/failure
│   └── config.js               # Canonical state vocabularies and defaults
├── errors/
│   └── SceneError.js           # Scene-specific codes sharing the EngineError shape
├── engine/
│   ├── Engine.js               # attachScenes() and lifecycle mapping
│   └── GameLoop.js             # Scene update and render handoffs around user hooks
└── index.js                    # Re-exports scene public surface

tests/
├── fakes/
│   └── FakeScene.js            # Records notification order without timing or rendering
├── unit/
│   ├── scenes.test.js
│   ├── frame-handoff.test.js
│   ├── scene-lifecycle.test.js
│   ├── scene-errors.test.js
│   ├── diagnostics-scene.test.js
│   └── scene-disposal.test.js
└── integration/
    ├── scene-transitions.test.js
    ├── scene-frame.test.js
    ├── scene-engine.test.js
    ├── scene-failures.test.js
    ├── scene-diagnostics.test.js
    ├── scene-disposal-engine.test.js
    └── scene-soak.test.js

examples/
└── scene-demo/
    ├── index.html
    └── main.js

scripts/serve.js                 # Reused static demo server
compose.yaml                     # Reused engine-tests and engine-demo services
```

**Structure Decision**: Extend the existing single project rather than adding a package.
Scene modules live under `src/scene/` beside the feature 001 and 002 subsystems, tests
follow the existing `tests/unit` and `tests/integration` split, fakes extend `tests/fakes/`,
and a new browser demo sits beside the existing demos. The static server and Compose
services are reused unchanged.

## Complexity Tracking

> No constitution violations were identified, so no complexity-tracking entries are required.
