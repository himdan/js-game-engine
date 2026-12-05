# Implementation Plan: Entity Activation

**Branch**: `014-entity-activation` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/014-entity-activation/spec.md`

## Summary

Add explicit per-entity active/inactive state to the existing 004 entity system. `EntityManager.setActive(id, active)` and `isActive(id)` provide strict, atomic control; snapshots gain a frozen `active` field; scene and engine lifecycle preserve caller-owned activation state. Stable `EntityError` codes and frozen diagnostics follow existing subsystem patterns.

## Technical Context

**Language/Version**: Native JavaScript ES modules; zero runtime dependencies.
**Primary Dependencies**: None; `node:test` in tests only.
**Storage**: In-memory entity records and snapshots; no persistence.
**Testing**: Docker Compose `engine-tests`; 004 suites must remain unchanged.
**Performance Goals**: O(1) activation lookup; no allocation on observational reads.
**Constraints**: Preserve 004 contracts, `engine.info`, stable identities, atomic validation, Docker-only validation.
**Scale/Scope**: One boolean per entity; independent of hierarchy; additive exports.

## Constitution Check

| Principle / Constraint | Assessment | Evidence |
|---|---|---|
| Native Web Technologies First | PASS | Plain ES modules; no deps. |
| Component-Based Architecture | PASS | Activation is entity metadata, not a new component requirement. |
| API Stability | PASS | Additive fields/methods; 004 unchanged. |
| Testability | PASS | Deterministic unit/integration/soak tests. |
| ADR Governance | PASS | Record in `docs/adr/0014-entity-activation.md` when implemented. |

**Gate result**: PASS.

## Project Structure

```text
specs/014-entity-activation/
├── plan.md, spec.md, research.md, data-model.md, quickstart.md, tasks.md
├── checklists/requirements.md
└── contracts/
    ├── entity-api.md
    ├── diagnostics.md
    └── errors.md
src/
├── entity/
│   ├── config.js              # Active defaults and state constants
│   ├── Entity.js              # Entity record/snapshot helpers with active
│   ├── EntityValidation.js    # Strict boolean and target validation
│   ├── EntityDiagnostics.js   # Frozen diagnostics builder
│   └── EntityManager.js       # setActive/isActive and lifecycle integration
├── errors/EntityError.js      # ENTITY_ERROR_CODES
├── scene/Scene.js             # Scene lifecycle leaves active state untouched
├── engine/Engine.js           # No engine.info change; lifecycle passthrough
└── index.js                   # Additive exports
tests/
├── fakes/entity-fixtures.js
├── unit/entity.test.js, entity-activation.test.js, entity-errors.test.js, diagnostics-entity.test.js
└── integration/entity-scene.test.js, entity-activation-soak.test.js
```

## Phased Implementation

1. **Setup**: Align documents; baseline 004 tests in Docker.
2. **Foundational**: Add `ENTITY_ERROR_CODES`, config, strict validation, snapshot helpers, diagnostics builder, fixtures, exports.
3. **US1**: Tests first, then `setActive`, `isActive`, snapshot `active`, idempotence, atomic errors.
4. **US2**: Tests first, then scene/engine lifecycle retention, destruction/disposal rejection.
5. **US3**: Tests first, then diagnostics freeze/soak, export verification, 004 compatibility.
6. **Polish**: Docs, ADR, full Docker validation, zero-dep check.

## Validation Strategy

- Targeted commands in [quickstart.md](./quickstart.md).
- Full validation: `docker compose run --rm engine-tests npm test`.
- Run existing 004 entity/scene suites unchanged.
- `npm run lint` and dependency import grep in `src/`.
- Compatibility assertions: entity ids, components, transform hierarchy, and `engine.info` unchanged.

## Compatibility Notes

- Entities default to active; no migration needed for existing definitions.
- Inactive entities remain in scene registries and snapshots; systems decide processing rules.
- Destroyed entity ids are never reactivated; foreign ids reject.
- Diagnostics are on `EntityManager.diagnostics`; `engine.info` untouched.
