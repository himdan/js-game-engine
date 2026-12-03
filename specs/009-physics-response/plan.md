# Implementation Plan: Physics Response

**Branch**: `009-physics-response` | **Date**: 2026-12-01 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/009-physics-response/spec.md`

## Summary

Extend the existing 008 `PhysicsManager` with deterministic 2D collision response. Colliders gain body type (`STATIC`, `KINEMATIC`, `DYNAMIC`), mass, and restitution metadata. During explicit `step(delta)`, after linear integration the manager resolves overlapping enabled participating pairs with impulse-based velocity response and deterministic positional correction. Default body type is `KINEMATIC` to preserve 008 motion/observation behavior; dynamic bodies opt into response. All new metadata is validated, frozen in snapshots/diagnostics as documented additive fields, and covered by stable errors. No renderer, DOM, network, wall-clock, callback, or runtime dependency is added.

## Technical Context

**Language/Version**: Native JavaScript ES modules, dependency-free, matching existing engine core.  
**Primary Dependencies**: None. Built-in `node:test` and `node:perf_hooks` in tests only.  
**Storage**: In-memory manager-owned collider records, caches, and diagnostics; no persistence.  
**Testing**: Docker Compose `engine-tests`; `node:test` unit/integration/soak suites; no npm install.  
**Target Platform**: Modern browsers supporting ES modules; headless Node.js in Docker for validation.  
**Project Type**: Optional subsystem extension in a browser-focused JavaScript engine library.  
**Performance Goals**: 1,000 colliders, 1,000 fixed steps with response, 10,000 reads, 100 lifecycle cycles; deterministic results; mean read handoff below 0.167 ms.  
**Constraints**: Zero runtime dependencies; no renderer/scene/input/asset/DOM/network/wall-clock coupling; no game-loop hook; immutable manager-owned snapshots; atomic validation; explicit release/disposal; Docker-only validation.  
**Scale/Scope**: Extends 008 shapes (axis-aligned rectangles, circles). Adds response properties and impulse resolution. Excludes rotation, angular velocity, friction, joints, constraints, CCD, broadphase, force accumulators.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / Constraint | Assessment | Evidence |
|------------------------|------------|----------|
| Native Web Technologies First | PASS | Plain ES modules; no runtime dependency. |
| Modular Architecture and Separation of Concerns | PASS | Response stays inside `src/physics/*`; engine integration contract unchanged except additive behavior. |
| Component-Based Game Architecture | PASS | Body properties are collider metadata; no game-specific inheritance. |
| Rendering Backend Independence | PASS | No renderer/canvas/DOM access. |
| Performance and Resource Efficiency | PASS | Deterministic pairwise resolution at 008 scale; cached observations/diagnostics; explicit disposal. |
| Extensibility and Reusability | PASS | Additive API/contracts; advanced physics remains future work. |
| Testability and Software Quality | PASS | Deterministic fixtures, stable errors, atomic rejections, unit/integration/soak coverage. |
| Developer Experience and Documentation | PASS | Contracts, quickstart, README/demo updates planned. |
| Browser Compatibility and Platform Independence | PASS | No direct browser APIs in runtime path. |
| Incremental and Evidence-Based Development | PASS | Spec-first, tests-first, Docker validation gates. |
| Architecture Constraints 1–7 | PASS | Lifecycle explicit; no internal leakage; engine.info unchanged. |

**Phase 0 gate result**: PASS.  
**Phase 1 re-check result**: PASS - additive fields and response resolution do not introduce coupling or constitutional violations.

## Project Structure

### Documentation (this feature)

```text
specs/009-physics-response/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/
│   └── requirements.md
├── contracts/
│   ├── physics-api.md
│   ├── collision-math.md
│   ├── errors.md
│   ├── diagnostics.md
│   ├── engine-integration.md
│   └── testability.md
└── tasks.md
```

### Source Code (repository root)

```text
src/
├── physics/
│   ├── config.js              # Add BodyType and response defaults/vocab
│   ├── Collider.js            # Unchanged public handle shape
│   ├── PhysicsValidation.js   # Validate bodyType/mass/restitution/options
│   ├── PhysicsMath.js         # Overlap + normals + impulse/positional response
│   ├── PhysicsDiagnostics.js  # Additive diagnostic fields if documented
│   └── PhysicsManager.js      # Body props, setBody, response resolution in step
├── errors/
│   └── PhysicsError.js        # Reuse/clarify existing stable error codes for body validation
├── engine/
│   └── Engine.js              # No contract change expected; verify only
└── index.js                   # Export BodyType/additive public surface as needed

tests/
├── fakes/
│   └── physics-fixtures.js
├── unit/
│   ├── physics.test.js                    # extend
│   ├── physics-response.test.js           # new
│   ├── physics-validation.test.js         # extend
│   ├── physics-math.test.js               # extend
│   ├── physics-errors.test.js             # extend
│   └── diagnostics-physics.test.js        # extend if needed
└── integration/
    ├── physics-engine.test.js             # extend
    ├── physics-diagnostics.test.js        # extend
    └── physics-soak.test.js               # extend

examples/
└── physics-demo/
    ├── index.html                         # extend
    └── main.js                            # extend
```

**Structure Decision**: Extend existing `src/physics/` modules and 008 tests; add focused response unit tests where it improves clarity. No new runtime dependencies or subsystems.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| None | No constitutional violation identified. | N/A |