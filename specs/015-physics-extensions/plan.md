# Implementation Plan: Physics Extensions

**Branch**: `015-physics-extensions` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/015-physics-extensions/spec.md`

## Summary

Extend the existing 008/009 physics subsystem with acceleration, gravity, friction, point collision, layer filtering, trigger areas, and optional frozen collision events through the 012 EventManager. Defaults preserve existing step and observation behavior. Polygon collision, spatial partitioning, and CCD remain out of scope.

## Technical Context

**Language/Version**: Native JavaScript ES modules; zero runtime dependencies.
**Primary Dependencies**: None; `node:test` in tests only.
**Storage**: In-memory body/config/diagnostics; no persistence.
**Testing**: Docker Compose `engine-tests`; 008/009 suites must pass unchanged.
**Performance Goals**: Deterministic fixed-delta stepping; stable pair ordering; 1,000-run reproducibility.
**Constraints**: Preserve `step(delta)` authority and collision observation contracts; no polygon/partitioning/CCD; no DOM/network; Docker-only validation.
**Scale/Scope**: Rectangles, circles, point queries; bitmask layers; trigger reporting; optional 012 event publication.

## Constitution Check

| Principle / Constraint | Assessment | Evidence |
|---|---|---|
| Native Web Technologies First | PASS | Plain ES modules; no deps. |
| Modularity | PASS | Physics core isolated from events and rendering. |
| Extensibility | PASS | Optional 012 integration via `engine.events`; additive config. |
| Performance | PASS | Deterministic pair loop; no new broad-phase system. |
| Testability | PASS | Fixed-delta determinism tests and fake event manager. |
| API Stability | PASS | 008/009 contracts and `engine.info` unchanged. |
| ADR Governance | PASS | Record in `docs/adr/0015-physics-extensions.md` when implemented. |

**Gate result**: PASS.

## Project Structure

```text
specs/015-physics-extensions/
├── plan.md, spec.md, research.md, data-model.md, quickstart.md, tasks.md
├── checklists/requirements.md
└── contracts/
    ├── physics-api.md
    ├── events.md
    ├── diagnostics.md
    └── errors.md
src/
├── physics/
│   ├── config.js              # Defaults, gravity config, layer constants
│   ├── PhysicsBody.js         # Extended body record/snapshot helpers
│   ├── PhysicsValidation.js   # Config/delta/layer validation
│   ├── PhysicsMath.js         # Integration, point collision, pair filtering
│   ├── CollisionDetector.js   # Observations, triggers, pair ordering
│   ├── PhysicsDiagnostics.js  # Frozen diagnostics builder
│   └── PhysicsManager.js      # step(delta) and event integration
├── errors/PhysicsError.js
├── engine/Engine.js           # Attach/configure physics and expose events observationally
└── index.js                   # Additive exports
tests/
├── fakes/physics-fixtures.js
├── unit/physics.test.js, physics-extensions.test.js, physics-errors.test.js
└── integration/physics-engine.test.js, physics-events.test.js, physics-soak.test.js
```

## Phased Implementation

1. **Setup**: Align documents; baseline 008/009 tests in Docker.
2. **Foundational**: Add defaults/enums, `PhysicsError`, validation, extended snapshots, math helpers, diagnostics, fixtures, exports.
3. **US1**: Tests first, then acceleration/gravity/friction integration in `step(delta)` with unchanged defaults.
4. **US2**: Tests first, then point queries, layer filtering, trigger observations, and rejection of polygon/CCD fields.
5. **US3**: Tests first, then optional event publication via `engine.events`, diagnostics, soak, and compatibility.
6. **Polish**: Docs, ADR, full Docker validation, zero-dep check.

## Validation Strategy

- Targeted commands in [quickstart.md](./quickstart.md).
- Full validation: `docker compose run --rm engine-tests npm test`.
- Run 008/009 suites unchanged; verify collision observations equal baseline for default config.
- Event tests use fake 012 manager to capture frozen events; tests also cover detached manager.
- `npm run lint` and dependency grep; no host npm install.

## Compatibility Notes

- `step(delta)` remains the only simulation advance method; no implicit wall-clock updates.
- Existing observation shapes gain documented additive fields only.
- Event publication is optional and never required for physics correctness.
- Unknown polygon/partitioning/CCD fields reject rather than being silently ignored.
- `engine.info` remains unchanged; diagnostics stay on physics surfaces.
