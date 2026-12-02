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

**Scale/Scope**: 1,000 transforms, 10,000 world reads, 100 engine pause/resume cycles, one transform manager attached per engine, one transform per entity

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / Constraint | Status | Evidence |
|---|---|---|
| 1 — Specification-Driven Development | Pass | This plan derives from the completed and clarified `005` specification |
| 2 — Test-First Increments | Pass | Tasks place tests before implementation and preserve the failing-test gate |
| 3 — Component-Based Architecture | Pass | Transform state is a separate manager keyed by entity identity; no transform type is imposed on entity components |
| 4 — Rendering Backend Independence | Pass | Transform modules import no renderer, canvas, scene, timing or frame code |
| 5 — Physics and Collision Separation | Pass | No physics, collision or integration behavior is introduced |
| 6 — Input Abstraction | Pass | Transform modules import no input module and receive no input events |
| 7 — Diagnostics and Observability | Pass | Frozen diagnostics expose counts, identities, relationships, latest operation and latest failure |
| 8 — Explicit Error Handling | Pass | `TransformError` and `TRANSFORM_ERROR_CODES` define stable codes, phases and fields |
| 9 — Browser Portability and Graceful Failure | Pass | Core behavior uses no DOM, wall clock, performance API, random source or network |
| 10 — Incremental and Evidence-Based Development | Pass | Scope is limited to local transforms, hierarchy, world reads, lifecycle and diagnostics |
| Architecture 1 — Independence from editor tooling | Pass | No editor imports or tooling surfaces |
| Architecture 2 — Game logic independent of renderer | Pass | World transforms are plain data returned to callers; no draw call or renderer context |
| Architecture 3 — Defined interfaces | Pass | Contracts define public API, hierarchy, math, errors, engine mapping, diagnostics and testability |
| Architecture 4 — Explicit lifecycle | Pass | `TransformManagerState`, engine mapping and observer disposal are explicit |
| Architecture 5 — Async asset loading non-blocking | Pass | No asset loading is introduced |
| Architecture 6 — Independent subsystem configuration | Pass | Transform manager uses no engine config or platform access |
| Architecture 7 — Internal details do not leak | Pass | Only frozen snapshots and identities are exposed; maps, records and cached matrices stay private |

No constitution violations were found; complexity tracking is empty.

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
    ├── Transform.js                  # opaque record and read-only local snapshot
    ├── TransformMath.js              # pure PRS validation, rotation and composition
    ├── TransformDiagnostics.js       # frozen snapshot builders
    └── TransformManager.js           # registry, hierarchy, queries, lifecycle, diagnostics

tests/
├── fakes/
│   ├── FakeTransformObserver.js      # controlled entity destruction notifications
│   └── FakeTransformSink.js          # callback recorder for observer wiring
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
