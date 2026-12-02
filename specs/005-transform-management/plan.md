# Implementation Plan: Transform Management

**Branch**: `005-transform-management` | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/005-transform-management/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command; its definition describes the execution workflow.

## Summary

Add a dependency-free transform layer that registers one local spatial record per entity,
maintains a one-parent hierarchy in registration order, and resolves immutable world
position, rotation and scale snapshots by walking ancestors. The manager is attached to the
engine like the existing scene, input and entity subsystems, receives entity destruction and
manager disposal notifications through a narrow observer hook, and exposes frozen diagnostics
without frame-driven work or rendering, physics, input or asset coupling.

## Technical Context

**Language/Version**: JavaScript ECMAScript modules running on Node.js 20+ inside Docker

**Primary Dependencies**: None; Node.js built-in `node:test` only for tests

**Storage**: In-memory ordered registry keyed by entity identity; no persistence

**Testing**: `node --test --test-concurrency=1 tests/unit tests/integration` through `engine-tests`

**Target Platform**: Browser-capable JavaScript runtime; validation uses the existing Docker Compose services

**Project Type**: Dependency-free JavaScript engine library with browser demos

**Performance Goals**: With 1,000 entities, 1,000 hierarchy updates and 10,000 world reads, mean world-read handoff below 0.167 ms without a rendering surface

**Constraints**: No runtime dependencies, no npm install step, no browser or wall-clock dependency in core behavior, no renderer/physics/input/asset imports in transform modules, no game-specific component types

**Scale/Scope**: 1,000 transforms, 10,000 world reads, 100 pause/resume/stop/visibility cycles, one transform manager attached per engine, one transform per entity

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Ratified requirement | Status | Evidence |
|---|---|---|
| Principle 1 — Native Web Technologies First | Pass | Native ES modules only; no package dependency or another game engine; the browser demo uses the existing Canvas 2D engine surface while transform core uses no platform API |
| Principle 2 — Modular Architecture and Separation of Concerns | Pass | `src/transform/` is an independent subsystem with explicit contracts in `contracts/`; no circular dependency with scene, renderer, input, physics or asset modules |
| Principle 3 — Component-Based Game Architecture | Pass | Transforms key stable entity identities without adding game-specific components or inheritance; transformations remain decoupled from rendering, physics and input |
| Principle 4 — Rendering Backend Independence | Pass | Transform modules import no renderer, canvas or draw call; callers receive frozen data that any backend can consume |
| Principle 5 — Performance and Resource Efficiency | Pass | World values resolve on demand, diagnostics stay bounded, disposal is explicit, and T047 measures 10,000 reads with a test-only benchmark clock against the 0.167 ms mean threshold |
| Principle 6 — Extensibility and Reusability | Pass | Public API is documented in `contracts/transform-api.md`; the manager is attachable to any engine and contains no game-specific behavior; extension points have explicit contracts |
| Principle 7 — Testability and Software Quality | Pass | Unit, integration and soak tests use `node:test`, deterministic fakes and injected inputs; the API exposes no clock, random source, DOM or network dependency |
| Principle 8 — Developer Experience and Documentation | Pass | Consistent `attach*` naming, documented defaults, diagnostic errors, `README.md`, `quickstart.md` and a browser demo demonstrate real usage |
| Principle 9 — Browser Compatibility and Platform Independence | Pass | Core behavior uses no DOM or user-agent assumptions; engine visibility changes use the existing platform abstraction; unsupported behavior is expressed through stable errors |
| Principle 10 — Incremental and Evidence-Based Development | Pass | The full `005` spec chain precedes implementation; ADRs are recorded in `research.md`; acceptance criteria and final validation gates are explicit |
| Architecture Constraint 1 — Runtime independent of editor tooling | Pass | No editor imports or tooling surfaces are introduced |
| Architecture Constraint 2 — Game logic independent of renderer implementations | Pass | Transform results are plain frozen data; no renderer context is required |
| Architecture Constraint 3 — Defined interfaces | Pass | Contracts define API, hierarchy, math, errors, engine mapping, diagnostics and testability |
| Architecture Constraint 4 — Explicit lifecycle | Pass | `TransformManagerState`, engine mapping and observer unlink behavior are explicit |
| Architecture Constraint 5 — Async asset loading non-blocking | Pass | No asset loading is introduced or blocked |
| Architecture Constraint 6 — Independent subsystem configuration | Pass | The transform manager uses no shared engine configuration or platform access |
| Architecture Constraint 7 — Internal details do not leak | Pass | Only opaque identities, frozen snapshots and frozen diagnostics are exposed; maps, records and cached state stay private |
| Governance — Specification-Driven Development | Pass | Constitution → spec → plan → tasks → analyze → implement is being followed |
| Governance — Architectural Decision Records | Pass | `research.md` records ten ADRs with context, decision, alternatives and consequences |
| Governance — Quality Gate | Pass | Implementation must match the approved spec, include automated tests and documented interfaces, and validate every acceptance criterion before completion |
| Governance — Compliance Review | Pass | This table is the increment compliance review; final evidence is recorded by T048 and T049 |

No constitution violations were found; no deviation requires a new exception beyond the ADRs in `research.md`. Complexity tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/005-transform-management/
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
├── engine/
│   └── Engine.js                     # attachTransforms(), lifecycle mapping, observer wiring
├── entity/
│   └── EntityManager.js              # optional transform observer notifications
├── errors/
│   └── TransformError.js             # stable error codes and shape
├── index.js                          # public transform exports
└── transform/
    ├── config.js                     # TransformState, TransformManagerState, defaults
    ├── Transform.js                  # opaque record and internal local values
    ├── TransformMath.js              # canonical frozen local/world snapshot builder and PRS composition
    ├── TransformDiagnostics.js       # frozen snapshot builders
    └── TransformManager.js           # registry, hierarchy, queries, lifecycle, diagnostics

tests/
├── fakes/
│   ├── FakeTransformObserver.js      # controlled entity destruction notifications
│   └── FakeEntitySink.js             # controlled entity source and observer wiring
├── unit/
│   ├── transforms.test.js
│   ├── transform-hierarchy.test.js
│   ├── transform-math.test.js
│   ├── transform-errors.test.js
│   ├── transform-lifecycle.test.js
│   └── diagnostics-transform.test.js
└── integration/
    ├── transform-entity.test.js
    ├── transform-engine.test.js
    ├── transform-diagnostics.test.js
    └── transform-soak.test.js

examples/
└── transform-demo/
    ├── index.html
    └── main.js
```

**Structure Decision**: Use the existing single-project layout. Transform code lives under
`src/transform/`, its error surface under `src/errors/TransformError.js`, and tests under the
existing `tests/unit/`, `tests/integration/` and `tests/fakes/` directories. The browser demo
uses only the public API from `src/index.js`. No new runtime dependency, package script or
Compose service is added.

## Implementation Approach

1. Validate inputs in `TransformMath` before any registry or hierarchy mutation.
2. Store one `Transform` per registered entity in an ordered map; parent links are stored as
   identities and children as ordered identity arrays.
3. Resolve world transforms by walking parent identities to the root, then composing from root
   to leaf using the formula in `contracts/math.md`; return frozen snapshots only.
4. Detect cycles by walking upward from the proposed parent before mutating a link.
5. Notify the attached transform manager from `EntityManager.destroyEntity()` and
   `EntityManager.dispose()` through the narrow observer methods; keep that hook optional so
   existing entity-only usage is unchanged.
6. Map engine lifecycle to `attach()`, `suspend()`, `resume()` and `dispose()` without adding
   any game loop callback or frame timing.
7. Build diagnostics from canonical fields, cache until an observable change, and keep them
   readable after disposal.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| None | — | — |
