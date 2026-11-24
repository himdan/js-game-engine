# Implementation Plan: Input System

**Branch**: `002-input-system` | **Date**: 2026-11-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-input-system/spec.md`

## Summary

Implement a dependency-free input subsystem that collects keyboard, pointer and touch
state from an injectable event source, normalizes it into a read-only per-cycle
snapshot of logical actions with once-per-cycle press and release edges, and validates
configurable binding sets including plain-data export and import. The subsystem attaches
to the existing engine lifecycle, clears held state on interruptions, exposes an
actionable error contract, and adds no game-specific behavior or rendering coupling.

## Technical Context

**Language/Version**: JavaScript ES2022+ ES modules; Node.js 20+ inside the container;
modern browsers at runtime

**Primary Dependencies**: None at runtime. Test execution uses the built-in `node:test`
runner; no npm packages are added.

**Storage**: None persistent. Binding sets exist in memory and have a documented plain-data
representation for export and import; no save service or browser storage is introduced.

**Testing**: `node:test` unit and integration suites executed through
`docker compose run --rm engine-tests npm test`; deterministic behavior via an injected
event source and fake surface rather than real device timing.

**Target Platform**: Modern browsers with keyboard, pointer and touch support; host
requires Docker Engine with the Compose plugin only.

**Project Type**: Browser game engine library, single project at the repository root.

**Performance Goals**: Input processing adds under 1 percent of available frame time
with 50 configured actions at the engine default cadence; pointer position within 1
logical pixel; snapshot stable for the whole cycle; no new per-frame objects in steady
state.

**Constraints**: Zero runtime dependencies; no game logic in core; no dependency on
rendering, physics, scenes or entities; errors carry a stable code, message and
offending field or control; one physical control cannot be bound to two actions;
keyboard-only access is declared per action by the game; Docker Compose is the only
supported validation environment.

**Scale/Scope**: 50 configured actions, three input modalities (keyboard, pointer,
touch), multiple independently tracked touch contacts, and binding sets small enough to
validate fully on every change.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / constraint | Assessment | Evidence |
|---|---|---|
| 1 — Native Web Technologies First | Pass | Platform input APIs only; zero runtime dependencies; no game engine dependency |
| 2 — Modular Architecture | Pass | Dedicated `src/input/` modules with contracts; no circular dependency with engine or renderer |
| 3 — Component-Based Architecture | Pass | Actions and controls are composable data; no inheritance requirement for games |
| 4 — Rendering Backend Independence | Pass | Input consumes an abstract surface for coordinate space; never touches a renderer context |
| 5 — Performance and Resource Efficiency | Pass | Frozen snapshot reuse, bounded queues, explicit suspend/dispose; measurable via soak test |
| 6 — Extensibility and Reusability | Pass | Bindings are externally supplied and remappable; no game genre defaults |
| 7 — Testability and Software Quality | Pass | Injected event source; deterministic unit/integration tests; no wall-clock dependence |
| 8 — Developer Experience | Pass | Documented API, defaults and error contract; browser demo |
| 9 — Browser Compatibility | Pass | Capability detection; keyboard, pointer and touch considered; graceful failure |
| 10 — Incremental and Evidence-Based | Pass | Spec, clarification, plan, ADR log and acceptance criteria precede implementation |
| Architecture constraint 1 (runtime independent of editor) | Pass | No editor tooling in this feature |
| Architecture constraint 2 (logic independent of renderer) | Pass | Input has no renderer dependency |
| Architecture constraint 3 (defined interfaces) | Pass | Contracts define public API, bindings, snapshot, errors and engine integration |
| Architecture constraint 4 (explicit lifecycle) | Pass | Attach, suspend, resume and dispose with terminal disposal |
| Architecture constraint 5 (async loading) | Not applicable | No asset loading in this feature |
| Architecture constraint 6 (independent subsystem config) | Pass | Binding sets configured independently of engine config |
| Architecture constraint 7 (no internal leakage) | Pass | Only public contracts are exported |

All gates pass; no violations require justification.

### Post-Design Re-Check

After Phase 1 design, all gates remain satisfied. The binding set, snapshot, error and
engine-integration contracts stay within the public surface already assessed above; no
new runtime dependency, renderer coupling, storage requirement or game-specific behavior
was introduced. The one outstanding clarification item (touch-contact scale) was resolved
in R-010 without violating the 50-action performance goal, so no complexity-tracking
entries are required.

## Project Structure

### Documentation (this feature)

```text
specs/002-input-system/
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
├── input/
│   ├── InputController.js       # Public lifecycle and cycle orchestration
│   ├── BindingSet.js            # Normalization, validation, export/import
│   ├── InputSnapshot.js         # Frozen per-cycle snapshot construction
│   ├── InputEventQueue.js       # Ordered event buffering and edge derivation
│   ├── KeyboardSource.js        # Physical-key state adapter
│   ├── PointerSource.js         # Pointer position, buttons and inside flag
│   ├── TouchSource.js           # Independent touch-contact tracking
│   └── config.js                # Defaults and supported control vocabulary
├── errors/
│   └── InputError.js            # Input-specific codes sharing EngineError shape
├── engine/
│   ├── Engine.js                # Extended to own and drive the input controller
│   └── GameLoop.js              # Calls input begin-cycle before update
└── index.js                     # Re-exports input public surface

tests/
├── fakes/
│   ├── FakeEventSource.js       # Deterministic keyboard/pointer/touch event injection
│   └── FakeInputSurface.js      # Logical surface dimensions and bounds
├── unit/
│   ├── bindings.test.js
│   ├── snapshot.test.js
│   ├── edges.test.js
│   └── errors.test.js
└── integration/
    ├── input-engine.test.js
    ├── input-interruptions.test.js
    ├── input-pointer-touch.test.js
    └── input-soak.test.js

examples/
└── input-demo/
    ├── index.html
    └── main.js

scripts/serve.js                 # Reused static demo server
compose.yaml                     # Reused engine-tests and engine-demo services
```

**Structure Decision**: Extend the existing single project rather than adding a package.
Input modules live under `src/input/` beside the feature 001 subsystems, tests follow the
existing `tests/unit` and `tests/integration` split, fakes extend `tests/fakes/`, and a
new browser demo sits beside `examples/minimal-demo/`. The existing static server and
Compose services are reused unchanged.

## Complexity Tracking

> No constitution violations were identified, so no complexity-tracking entries are required.
