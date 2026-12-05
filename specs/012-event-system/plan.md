# Implementation Plan: Event System

**Branch**: `012-event-system` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/012-event-system/spec.md`

## Summary

Add an optional, dependency-free `EventManager` that owns a bounded FIFO queue of deeply frozen event snapshots. The engine owns the manager, exposes it through `engine.events`, and publishes frozen lifecycle events. Consumption is limited to snapshot reads and explicit drain; no callbacks, promises, or observers are introduced. `engine.info` and all existing subsystem contracts remain unchanged.

## Technical Context

**Language/Version**: Native JavaScript ES modules; zero runtime dependencies.
**Primary Dependencies**: None; `node:test` in tests only.
**Storage**: In-memory bounded queue, sequence counter, and diagnostics; no persistence.
**Testing**: Docker Compose `engine-tests`; unit/integration/soak suites; no `npm install`.
**Target Platform**: Modern browsers with ES modules; headless Node.js in Docker for validation.
**Performance Goals**: O(1) append and drain; 10,000 observational diagnostics reads with no mutation.
**Constraints**: No callbacks/promises/observers; frozen snapshots; atomic validation; no wall-clock/network/DOM coupling; no runtime deps; Docker-only validation.
**Scale/Scope**: Configurable positive finite capacity; six documented lifecycle event types; observability for later physics/developer-tools features.

## Constitution Check

| Principle / Constraint | Assessment | Evidence |
|---|---|---|
| Native Web Technologies First | PASS | Plain ES modules; no runtime deps. |
| Modular Architecture | PASS | `src/events/` isolated from engine lifecycle wiring. |
| Extensibility and Reusability | PASS | Additive manager; later subsystems publish through the same API. |
| Performance and Resource Efficiency | PASS | Bounded queue, O(1) operations, cached diagnostics. |
| Testability | PASS | Fake managers, frozen command capture, stable errors, Docker tests. |
| Browser Compatibility | PASS | No browser APIs in core; headless validation. |
| API Stability / `engine.info` | PASS | Additive `engine.events` only; `engine.info` untouched. |
| ADR Governance | PASS | Record decision in `docs/adr/0012-event-system.md` when implemented. |

**Gate result**: PASS.

## Project Structure

```text
specs/012-event-system/
├── plan.md, spec.md, research.md, data-model.md, quickstart.md, tasks.md
├── checklists/requirements.md
└── contracts/
    ├── event-api.md
    ├── engine-integration.md
    ├── diagnostics.md
    └── errors.md
src/
├── events/
│   ├── config.js            # EventManagerState, defaults, lifecycle type constants
│   ├── Event.js             # Frozen record/snapshot builders
│   ├── EventQueue.js        # Bounded FIFO storage and drain
│   └── EventManager.js      # Public API, lifecycle, diagnostics
├── errors/EventError.js     # EVENT_ERROR_CODES and stable error shape
├── engine/Engine.js         # attachEvent, events getter, lifecycle publishing
└── index.js                 # Public exports
tests/
├── fakes/event-fixtures.js
├── unit/event.test.js, event-validation.test.js, event-errors.test.js, diagnostics-event.test.js
└── integration/event-engine.test.js, event-soak.test.js
```

**Structure decision**: Follow the 010 subsystem layout; place all storage and validation in `src/events/`, keep engine changes limited to ownership and lifecycle publication.

## Phased Implementation

1. **Setup**: Confirm documents align; capture baseline with `docker compose run --rm engine-tests node --test tests/unit/frame-handoff.test.js tests/integration/engine-loop.test.js`.
2. **Foundational**: Implement `EVENT_ERROR_CODES`, config/enums, frozen event/queue primitives, diagnostics builder, fakes, and exports.
3. **US1**: Tests first, then `publish`, `snapshot`, `drain`, `clear`, validation, capacity enforcement, and diagnostics recording.
4. **US2**: Tests first, then engine `attachEvent`/getter and lifecycle publication in `Engine.js`; keep detach path no-op.
5. **US3**: Tests first, then public exports, freeze/soak hardening, disposal idempotence, and drain-after-dispose semantics.
6. **Polish**: Documentation, ADR, demo note, full Docker validation, zero-dependency verification.

## Validation Strategy

- Targeted unit/integration commands are in [quickstart.md](./quickstart.md).
- Full validation: `docker compose run --rm engine-tests npm test`.
- Syntax/dependency checks: `npm run lint` and explicit grep for runtime imports in `src/`.
- Compatibility: run existing engine, scene, entity, render, and physics suites unchanged; verify `engine.info` snapshot equality in integration tests.
- No host Node/npm install; all validation runs in the engine-tests container.

## Compatibility Notes

- No manager attached: engine lifecycle behavior is byte-for-byte unchanged.
- `engine.info` is not extended; event diagnostics live on `engine.events.diagnostics`.
- Lifecycle rejections publish no events; disposal tolerates a disposed manager without throwing.
- Public exports are additive; existing named exports remain stable.
