# Implementation Plan: Engine Core and Lifecycle

**Branch**: `001-engine-core-lifecycle` | **Date**: 2026-11-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-engine-core-lifecycle/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command; its definition describes the execution workflow.

## Summary

Deliver a dependency-free ES module library that owns engine initialization,
configuration, a six-state lifecycle, a browser-synchronized Game Loop,
elapsed-time management, a replaceable renderer boundary, a visibility policy,
read-only diagnostics, and explicit disposal. All browser coupling is isolated
behind injectable adapters so the core remains testable with Node's built-in
test runner and in-repo fakes. Development and validation run through a
Docker Compose-defined Node.js 20+ environment.

## Technical Context

**Language/Version**: JavaScript ES2022+ using native ES modules

**Primary Dependencies**: None at runtime; development-only Node.js 20+ built-in
`node:test` and `node:assert` with in-repo fakes, provided inside a Docker image

**Storage**: N/A - no persistence in this feature

**Testing**: `docker compose run --rm engine-tests npm test` with injected clock,
frame-scheduler, rendering-surface and visibility fakes; browser demo for end-to-end
checks served by `docker compose up --build engine-demo` and a dependency-free Node.js
static server

**Target Platform**: Evergreen browsers supporting ES modules, Canvas 2D,
requestAnimationFrame, performance.now and document.visibilityState; Docker Engine with
Compose plugin on the host; Node.js 20+ inside the container

**Project Type**: Browser library distributed as ES modules

**Performance Goals**: 60 fps default target; diagnostic overhead under 1 percent of
frame time; 250 ms maximum delta time; 95th percentile frame delta within 2 ms of the
target frame interval over 10,000 cycles; no steady-state per-frame allocations in the
core execution path

**Constraints**: No external runtime dependencies; no game logic in the core; rendering
behind a replaceable contract; Engine contains no Canvas drawing; STOPPED is terminal;
invalid transitions raise actionable errors; no circular module dependencies; Docker
Compose is the only supported development environment

**Scale/Scope**: One engine instance per rendering surface; six lifecycle states; nine
configuration fields; one Canvas 2D renderer adapter; no persistence or network

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

All gates pass. Traceability to the constitution:

| Source | Requirement | Plan response | Status |
|---|---|---|---|
| Principle 1 | Native web technologies first | ES modules, Canvas 2D, browser APIs; no runtime deps | PASS |
| Principle 2 | Modular architecture | Separate config, lifecycle, loop, time, renderer, diagnostics, platform modules | PASS |
| Principle 3 | Component-based architecture | Not applicable; no game objects in this feature | N/A |
| Principle 4 | Renderer independence | `Renderer` contract; Canvas 2D adapter; no drawing in Engine | PASS |
| Principle 5 | Performance and resources | rAF loop, monotonic clock, capped delta, explicit disposal, soak test | PASS |
| Principle 6 | Extensibility and reuse | Public API contract, documented defaults, no game-specific code | PASS |
| Principle 7 | Testability | Injectable fakes, unit/integration tests, deterministic timing | PASS |
| Principle 8 | Developer experience | Consistent API names, documented defaults/errors, quickstart and demo | PASS |
| Principle 9 | Browser compatibility | Evergreen targets, feature detection, graceful diagnostics | PASS |
| Principle 10 | Incremental development | Spec first, ADR-style decisions in research.md, measurable acceptance | PASS |
| Constraint 1 | Runtime independent of editor tooling | Demo and tooling live outside `src/` | PASS |
| Constraint 2 | Game logic independent of renderer | Renderer boundary enforced by contract | PASS |
| Constraint 3 | Defined module interfaces | Contracts in `contracts/` define all boundaries | PASS |
| Constraint 4 | Explicit lifecycle management | Six-state machine with reject-on-invalid rule | PASS |
| Constraint 6 | Independent subsystem config | Single validated config object with per-subsystem fields | PASS |
| Constraint 7 | No internal leakage | Read-only, frozen diagnostics snapshot | PASS |
| Development environment | Docker Compose constraint | Dockerfile, compose.yaml, containerized test/demo services | PASS |
| Governance | Spec Kit and ADRs | Spec, plan, research decisions, checklist in place | PASS |

Post-design re-check after Phase 1: no violations introduced; all gates remain PASS.
No complexity exceptions are required.

## Project Structure

### Documentation (this feature)

```text
specs/001-engine-core-lifecycle/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/requirements.md
├── contracts/
│   ├── engine-api.md
│   ├── configuration.md
│   ├── lifecycle.md
│   ├── renderer.md
│   └── time-and-diagnostics.md
└── tasks.md             # Phase 2 output (/speckit.tasks - not created here)
```

### Source Code (repository root)

```text
Dockerfile
compose.yaml
.dockerignore

scripts/
└── serve.js

src/
├── index.js
├── engine/
│   ├── Engine.js
│   ├── LifecycleState.js
│   └── GameLoop.js
├── config/
│   ├── EngineConfig.js
│   └── defaults.js
├── time/
│   ├── TimeService.js
│   └── Clock.js
├── renderer/
│   ├── Renderer.js
│   └── Canvas2DRenderer.js
├── diagnostics/
│   └── RuntimeDiagnostics.js
├── platform/
│   ├── BrowserEnvironment.js
│   └── VisibilityController.js
└── errors/
    └── EngineError.js

tests/
├── fakes/
│   ├── FakeClock.js
│   ├── FakeFrameScheduler.js
│   ├── FakeRenderingSurface.js
│   └── FakeDocument.js
├── unit/
│   ├── config.test.js
│   ├── lifecycle.test.js
│   ├── time.test.js
│   └── diagnostics.test.js
└── integration/
    ├── engine-init.test.js
    ├── engine-loop.test.js
    ├── visibility.test.js
    └── soak.test.js

examples/
└── minimal-demo/
    ├── index.html
    └── main.js
```

**Structure Decision**: Single ES module library at the repository root with no build step.
Browser-specific behavior is confined to `platform/` and `renderer/` adapters; tests use
in-repo fakes; the minimal demo is kept outside the runtime under `examples/`.

## Complexity Tracking

No constitution violations were identified; no complexity exceptions are required.
