# Implementation Plan: MVP Game

**Branch**: `017-mvp-game` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/017-mvp-game/spec.md`

## Summary

Deliver a small playable 2D game under `examples/mvp-game/` that exercises Engine, Scene, Entity/components, Transform, Input, Camera, Asset, Physics, and Render exclusively through public APIs. Provide documented controls, deterministic fixed-step headless tests with scripted input and fake capabilities, and keep all core modules and runtime dependencies untouched.

## Technical Context

**Language/Version**: Native JavaScript ES modules; zero runtime dependencies.
**Primary Dependencies**: Engine public exports only; `node:test` in tests.
**Storage**: In-memory demo state; no persistence.
**Testing**: Docker Compose `engine-tests`; deterministic headless harness.
**Performance Goals**: Stable 60 Hz simulation via fixed-step accumulator; no measurable regression elsewhere.
**Constraints**: Public APIs only; no core changes; no network/DOM in headless harness; deterministic output; Docker-only validation.
**Scale/Scope**: Single scene, one player, obstacles, pickups/triggers, HUD, camera follow, image/JSON assets.

## Constitution Check

| Principle / Constraint | Assessment | Evidence |
|---|---|---|
| Separation of Concerns | PASS | Example imports public entry point only. |
| Component-Based Architecture | PASS | Entities/components/transforms built via public APIs. |
| Performance | PASS | Simple scene; fixed-step simulation. |
| Testability | PASS | Scripted input and fake capabilities. |
| API Stability | PASS | No core changes; `engine.info` untouched. |
| ADR Governance | PASS | Record demo architecture in `docs/adr/0017-mvp-game.md` when implemented. |

**Gate result**: PASS.

## Project Structure

```text
specs/017-mvp-game/
├── plan.md, spec.md, research.md, data-model.md, quickstart.md, tasks.md
├── checklists/requirements.md
└── contracts/
    ├── public-api-usage.md
    ├── controls.md
    └── determinism.md
examples/mvp-game/
├── index.html
├── main.js
├── game.js                # Scene/entities/components/game rules
├── capabilities.js        # Browser capability adapters (outside core)
├── README.md              # Controls, goal, architecture
└── test-harness.js        # Deterministic headless harness used by tests
tests/
├── fakes/mvp-game-fixtures.js
└── integration/mvp-game.test.js, mvp-game-determinism.test.js
```

## Phased Implementation

1. **Setup**: Align documents; baseline engine integration tests in Docker.
2. **Foundational**: Build fake capabilities, deterministic harness scaffolding, demo scene builder, and public import audit.
3. **US1**: Tests first, then scene/entities/components/transform/input/camera/asset/physics/render integration and browser page.
4. **US2**: Tests first, then fixed-step determinism, scripted input, control docs, and fallback behavior.
5. **US3**: Tests first, then import-boundary checks, no-core-change verification, and full-suite compatibility.
6. **Polish**: Example documentation, demo listing, ADR, full Docker validation.

## Validation Strategy

- Targeted commands in [quickstart.md](./quickstart.md).
- Full validation: `docker compose run --rm engine-tests npm test`.
- Import audit: script asserts only `src/index.js` public exports are imported by `examples/mvp-game/`.
- Determinism: two runs with identical scripts compare serialized state and render commands.
- Browser smoke check from Docker static server; no host npm install.

## Compatibility Notes

- No public API additions are required; any missing capability becomes a documented spec gap, not a core patch.
- Existing tests run unchanged.
- Demo fallbacks must not mask engine errors in tests; failures are surfaced with documented messages.
- `engine.info` unchanged.
