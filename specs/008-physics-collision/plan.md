# Implementation Plan: Physics and Collision

**Branch**: `008-physics-collision` | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/008-physics-collision/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command; its definition describes the execution workflow.

## Summary

The increment adds one optional, dependency-free `PhysicsManager` that owns a registry of opaque 2D colliders, integrates stored velocities by explicit fixed steps, and publishes frozen collision observations and diagnostics. A collider handle is immutable and carries a hidden owner link; all manager-owned metadata is normalized, frozen and returned only through snapshots. Collision observation is cached, deterministic and ordered; it is never delivered through callbacks, promises, observers, a game-loop hook, rendering, input, assets, DOM, network or wall-clock time. Engine integration is lifecycle-only and preserves `engine.info`.

## Technical Context

**Language/Version**: Native JavaScript ES modules, matching the existing dependency-free engine core.

**Primary Dependencies**: None. Built-in `node:test` and `node:perf_hooks` are used only by tests.

**Storage**: In-memory manager-owned registries, retired identity maps and cached snapshots; no persistence.

**Testing**: Docker Compose service `engine-tests`; built-in `node:test` unit, integration and soak suites; no npm dependency installation.

**Target Platform**: Modern browsers supporting ES modules; headless Node.js inside the existing Docker image for validation.

**Project Type**: Optional subsystem in a browser-focused JavaScript engine library.

**Performance Goals**: With 1,000 colliders, 1,000 steps, 10,000 reads and 100 lifecycle cycles, mean read handoff stays below 0.167 ms; collision sets remain deterministic and correctly ordered.

**Constraints**: Zero runtime dependencies; no renderer, scene, input, asset, DOM, network or wall-clock coupling; no game-loop hook; immutable manager-owned snapshots; atomic validation; explicit release and disposal; Docker-only validation.

**Scale/Scope**: 1,000 active colliders, 1,000 accepted steps, 10,000 state/collision/diagnostics reads and 100 lifecycle cycles in the soak suite. First increment supports only axis-aligned rectangles and circles with linear velocity, strict positive overlap and no automatic collision response.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / Constraint | Assessment | Evidence |
|------------------------|------------|----------|
| Native Web Technologies First | PASS | Plain ES modules; no runtime dependency or external game engine. |
| Modular Architecture and Separation of Concerns | PASS | Physics is a standalone manager with explicit contracts and no cross-subsystem imports except engine lifecycle mapping. |
| Component-Based Game Architecture | PASS | Colliders reference developer-owned identities opaquely; no inheritance or game-specific behavior. |
| Rendering Backend Independence | PASS | No renderer import, draw call or canvas access. |
| Performance and Resource Efficiency | PASS | Explicit fixed step, bounded caches, frozen snapshots, measured read handoff and explicit disposal. |
| Extensibility and Reusability | PASS | Public API and contracts are documented; advanced shapes and response remain future extensions. |
| Testability and Software Quality | PASS | Deterministic fakes, unit/integration/soak suites, stable errors and observable state-only results. |
| Developer Experience and Documentation | PASS | README section, demo, quickstart and contracts. |
| Browser Compatibility and Platform Independence | PASS | No direct browser API; browser-facing demo is isolated under `examples/`. |
| Incremental and Evidence-Based Development | PASS | Spec, research, data model, contracts, tasks, tests-first implementation and validation gates. |
| Architecture Constraints 1–7 | PASS | Lifecycle is explicit; subsystems remain configurable and decoupled; internals do not leak through snapshots. |

**Phase 0 gate result**: PASS — no justification required.

**Phase 1 re-check result**: PASS — the selected center-based geometry, cached observations and engine-only lifecycle mapping introduce no constitutional deviation.

## Project Structure

### Documentation (this feature)

```text
specs/008-physics-collision/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── checklists/          # Specification quality gate
│   └── requirements.md
├── contracts/           # Phase 1 output (/speckit.plan command)
│   ├── physics-api.md
│   ├── collision-math.md
│   ├── errors.md
│   ├── diagnostics.md
│   ├── engine-integration.md
│   └── testability.md
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
src/
├── physics/
│   ├── config.js              # ColliderState and PhysicsManagerState
│   ├── Collider.js            # Frozen handle and hidden owner link
│   ├── PhysicsValidation.js   # Pure validation, target resolution, snapshots
│   ├── PhysicsMath.js         # Pure overlap predicates and pair ordering
│   ├── PhysicsDiagnostics.js  # Frozen operation/failure/diagnostics builders
│   └── PhysicsManager.js      # Registry, fixed step, collisions, lifecycle, cache
├── errors/
│   └── PhysicsError.js        # Stable error vocabulary and frozen details
├── engine/
│   └── Engine.js              # attachPhysics, physics getter, lifecycle, disposal order
└── index.js                   # Public physics exports

tests/
├── fakes/
│   └── physics-fixtures.js      # Deterministic owners, shapes, targets and observations
├── unit/
│   ├── physics.test.js
│   ├── physics-math.test.js
│   ├── physics-errors.test.js
│   ├── physics-validation.test.js
│   ├── physics-lifecycle.test.js
│   └── diagnostics-physics.test.js
└── integration/
    ├── physics-engine.test.js
    ├── physics-diagnostics.test.js
    └── physics-soak.test.js

examples/
└── physics-demo/
    ├── index.html
    └── main.js
```

**Structure Decision**: Use a new `src/physics/` module following the established `asset/` and `camera/` pattern. Add one error module under `src/errors/`, extend `src/engine/Engine.js` and `src/index.js`, add deterministic fakes under `tests/fakes/`, and add the demo under `examples/physics-demo/`. No build system, package manager or runtime dependency is introduced.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| None | No constitutional violation identified. | Not applicable. |
