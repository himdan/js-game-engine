# Implementation Plan: Asset Loading

**Branch**: `007-asset-loading` | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/007-asset-loading/spec.md`

**Note**: This plan is filled in by the `/speckit.plan` command; its workflow defines the two design phases below.

## Summary

Add a dependency-free asset subsystem to the 2D engine foundation. A developer registers an opaque asset request with a logical name and source reference, asks for loading without blocking, and observes pending, in-progress, loaded or failed state by reading the asset snapshot. The manager owns frozen metadata and diagnostics, keeps source and result values as opaque caller-supplied references, applies stable validation with atomic rejection, ignores stale completions after release or disposal, and follows engine lifecycle transitions without frame, renderer, scene, input, DOM or game-code coupling.

## Technical Context

**Language/Version**: ECMAScript modules; Node.js 20+ inside the existing container for validation

**Primary Dependencies**: None; tests use the built-in `node:test` runner

**Storage**: In-memory manager registry only; no persistence, file writes, or cache shared across managers

**Testing**: `npm test` through Docker Compose with deterministic injected fakes; focused suites and a dedicated soak test

**Target Platform**: Modern browsers for demos; Node.js 20 test runtime in Docker Compose; core remains browser-free

**Project Type**: Dependency-free JavaScript 2D engine library with optional subsystems

**Performance Goals**: 1,000 registered assets, 1,000 load-state updates, 10,000 state or diagnostics reads with mean read handoff below 0.167 ms, and 100 pause → resume → stop → start cycles with visibility transitions

**Constraints**: Zero runtime dependencies; no new npm packages; no renderer, scene, input, physics, audio, animation, UI, DOM, network or wall-clock coupling; manager-owned metadata deeply frozen; source and result values remain opaque caller-supplied references

**Scale/Scope**: One asset manager per engine, manager-scoped identities that are never reused, stable registration order across 1,000 records, and six prioritized user stories covering registration, loading, rejection, release, lifecycle and diagnostics

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Justification |
|-----------|------|---------------|
| 1 — Native Web Technologies First | PASS | The subsystem uses native JavaScript only; browser-specific concerns remain outside core and demos use the existing static server. |
| 2 — Modular Architecture and Separation of Concerns | PASS | Assets live in `src/asset/` with an explicit error module and manager boundary; no circular imports or subsystem coupling. |
| 3 — Component-Based Game Architecture | PASS | Assets are opaque records, not game objects; no entity, transform or component behavior is embedded. |
| 4 — Rendering Backend Independence | PASS | The manager never interprets or renders payloads and is independent of the replaceable renderer. |
| 5 — Performance and Resource Efficiency | PASS | Reads are on-demand, snapshots are cached only until observable change, and a measured soak test enforces the read budget. |
| 6 — Extensibility and Reusability | PASS | Public contracts define registration, loading, completion, release, lifecycle and diagnostics; no game-specific policy is included. |
| 7 — Testability and Software Quality | PASS | Deterministic fakes deliver sources and completions without browser, network or wall-clock timing; every requirement has testable acceptance criteria. |
| 8 — Developer Experience and Documentation | PASS | README, quickstart, contracts and a browser demo will document defaults, errors, lifecycle and validation commands. |
| 9 — Browser Compatibility and Platform Independence | PASS | Core has no DOM or browser-global access; the demo uses only public APIs and the existing platform layer. |
| 10 — Incremental and Evidence-Based Development | PASS | This increment follows completed features 001–006 and adds no complexity without a stated requirement. |

No constitution violations require justification.

## Project Structure

### Documentation (this feature)

```text
specs/007-asset-loading/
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
├── asset/
│   ├── Asset.js
│   ├── AssetDiagnostics.js
│   ├── AssetManager.js
│   ├── AssetValidation.js
│   └── config.js
├── errors/
│   └── AssetError.js
├── engine/
│   └── Engine.js
└── index.js

tests/
├── fakes/
│   ├── FakeAssetSink.js
│   └── FakeAssetSource.js
├── unit/
│   ├── asset-errors.test.js
│   ├── asset-lifecycle.test.js
│   ├── assets.test.js
│   ├── asset-validation.test.js
│   └── diagnostics-asset.test.js
└── integration/
    ├── asset-diagnostics.test.js
    ├── asset-engine.test.js
    └── asset-soak.test.js

examples/
└── asset-demo/
    ├── index.html
    └── main.js
```

**Structure Decision**: Use the repository's single-project layout. New runtime code is limited to `src/asset/`, `src/errors/AssetError.js`, the existing `src/engine/Engine.js` and `src/index.js`. Tests follow the existing unit/integration/fakes split, and the demo follows the existing `examples/` convention. No backend, frontend, mobile or separate package structure is introduced.

## Constitution Check (Post-Design)

*Re-evaluated after Phase 1 design artifacts were generated.*

All ten gates still pass. The chosen contracts keep asset records opaque, preserve renderer and platform independence, use deterministic injected completions for testability, and add no runtime dependency or game-specific behavior. The read budget and 100-cycle integration coverage provide measurable evidence for the performance and incremental-development principles. No new violations were introduced by the data model, contracts or quickstart.

## Complexity Tracking

No constitution violations were identified, so no complexity justification is required.
