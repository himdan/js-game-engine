# Implementation Plan: Entity and Component System

**Branch**: `004-entity-component-system` | **Date**: 2026-11-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-entity-component-system/spec.md`

## Summary

Implement a dependency-free entity/component subsystem that owns opaque, identifiable
game objects and developer-supplied component data. An entity manager creates entities
with never-reused identities, attaches one component per non-empty name, replaces or
removes components atomically, and answers deterministic composition queries. Optional
component release callbacks are invoked exactly once with contained failures. The manager
attaches to the existing engine lifecycle, exposes read-only diagnostics, and disposes
explicitly without coupling to rendering, physics, input, assets or game-specific types.
No system scheduler, transform hierarchy or scene ownership is introduced.

## Technical Context

**Language/Version**: JavaScript ES2022+ ES modules; Node.js 20+ inside the container;
modern browsers at runtime

**Primary Dependencies**: None at runtime. Tests use the built-in `node:test` runner; no
npm packages are added.

**Storage**: None persistent. Entities, components and diagnostics exist only in memory
for the lifetime of the manager; no save service or browser storage is introduced.

**Testing**: `node:test` unit and integration suites executed through
`docker compose run --rm engine-tests npm test`; deterministic behavior via injected
component values, release callbacks and identities rather than wall-clock time or a real
rendering surface.

**Target Platform**: Modern browsers supported by the existing engine core; the host
requires Docker Engine with the Compose plugin only.

**Project Type**: Browser game engine library, single project at the repository root.

**Performance Goals**: With 1,000 entities and 10,000 composition queries, mean query
handoff stays under 0.167 ms at the 60 fps reference cadence; query allocation is a single
frozen result array per call.

**Constraints**: Zero runtime dependencies; no game-specific components or defaults; no
dependency on renderer internals, scenes, physics, input or assets; stable error codes with
actionable messages and offending identifiers; all behavior verifiable without a browser
or wall-clock time; Docker Compose is the only supported validation environment.

**Scale/Scope**: 100 created entities, 50 destroyed entities, 1,000 component operations,
1,000 queries over 1,000 entities, 100 engine pause/resume cycles; operation and failure
records bounded to the latest occurrence.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / constraint | Assessment | Evidence |
|---|---|---|
| 1 — Native Web Technologies First | Pass | Core JavaScript modules only; zero runtime dependencies; no external engine |
| 2 — Modular Architecture and Separation of Concerns | Pass | Dedicated `src/entity/` modules behind contracts; no imports from scene, renderer, input or physics |
| 3 — Component-Based Game Architecture | Pass | Opaque entities with developer-supplied components; no inheritance requirement and no engine-defined component types |
| 4 — Rendering Backend Independence | Pass | Components are plain values; no renderer context, draw call or frame handoff is introduced |
| 5 — Performance and Resource Efficiency | Pass | Map registry, monotonic identity, single frozen query result and explicit release path with a measurable soak test |
| 6 — Extensibility and Reusability | Pass | New component names require no module change; public contracts document the extension surface |
| 7 — Testability and Software Quality | Pass | Injected values and release callbacks; deterministic unit, integration and soak suites |
| 8 — Developer Experience and Documentation | Pass | Documented API, errors and diagnostics; browser demo using only the public surface |
| 9 — Browser Compatibility and Platform Independence | Pass | No browser-specific APIs in entity logic; lifecycle follows existing platform abstractions |
| 10 — Incremental and Evidence-Based Development | Pass | Spec, clarifications, plan, ADR log and acceptance criteria precede implementation; system scheduling deferred |
| Architecture constraint 1 (runtime independent of editor) | Pass | No editor tooling in this feature |
| Architecture constraint 2 (logic independent of renderer) | Pass | Entities hold data only and never receive a rendering backend |
| Architecture constraint 3 (defined interfaces) | Pass | Contracts define entity API, lifecycle, errors, engine integration, diagnostics and testability |
| Architecture constraint 4 (explicit lifecycle) | Pass | Entity and manager states with terminal disposal and mapped engine lifecycle |
| Architecture constraint 5 (async loading) | Not applicable | No asset loading in this feature |
| Architecture constraint 6 (independent subsystem config) | Pass | Entities are configured independently of engine, input and scene configuration |
| Architecture constraint 7 (no internal leakage) | Pass | Only contract members are exported; registries never leave the manager |

All gates pass; no violations require justification.

### Post-Design Re-Check

After Phase 1 design, all gates remain satisfied. The contracts stay within the public
surface assessed above: no runtime dependency, renderer coupling, scene ownership,
transform hierarchy, system scheduler, storage requirement or game-specific component was
introduced. Component release failures remain contained and observable without changing
engine-level runtime failure handling. No complexity-tracking entries are required.

## Project Structure

### Documentation (this feature)

```text
specs/004-entity-component-system/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
│   ├── entity-api.md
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
├── entity/
│   ├── Entity.js               # Opaque entity with component map and identity
│   ├── EntityManager.js        # Registry, operations, queries, lifecycle and disposal
│   ├── EntityDiagnostics.js    # Read-only observable state and latest records
│   └── config.js               # Canonical state vocabularies and operation names
├── errors/
│   └── EntityError.js          # Entity-specific codes sharing the EngineError shape
├── engine/
│   └── Engine.js               # attachEntities() and lifecycle mapping
└── index.js                    # Re-exports entity public surface

tests/
├── fakes/
│   ├── FakeComponent.js        # Counts optional release callbacks deterministically
│   └── FakeEntityObserver.js   # Samples diagnostics at injected checkpoints
├── unit/
│   ├── entities.test.js
│   ├── components.test.js
│   ├── entity-queries.test.js
│   ├── entity-lifecycle.test.js
│   ├── entity-errors.test.js
│   ├── entity-diagnostics.test.js
│   └── entity-disposal.test.js
└── integration/
    ├── entity-composition.test.js
    ├── entity-engine.test.js
    ├── entity-failures.test.js
    ├── entity-diagnostics.test.js
    ├── entity-disposal-engine.test.js
    └── entity-soak.test.js

examples/
└── entity-demo/
    ├── index.html
    └── main.js

scripts/serve.js                 # Reused static demo server
compose.yaml                     # Reused engine-tests and engine-demo services
```

**Structure Decision**: Extend the existing single project rather than adding a package.
Entity modules live under `src/entity/` beside the feature 001–003 subsystems, tests
follow the existing `tests/unit` and `tests/integration` split, fakes extend
`tests/fakes/`, and a new browser demo sits beside the existing demos. The static server
and Compose services are reused unchanged. GameLoop needs no change because entities are
not frame-driven in this increment.

## Complexity Tracking

> No constitution violations were identified, so no complexity-tracking entries are required.
