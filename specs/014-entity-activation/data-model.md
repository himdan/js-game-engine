# Data Model: Entity Activation

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## Entity record extension

| Field | Type | Default | Rule |
|---|---|---|---|
| `active` | boolean | `true` | Strict boolean; mutable via `setActive`; immutable in snapshots |

All existing 004 entity fields (id, name, components, transform id, parent/children) remain unchanged.

## EntitySnapshot (frozen, extended)

Existing 004 fields plus `active` appended in documented order. Earlier snapshots never change. A snapshot is not a mutation target; targets are ids or documented handles.

## ENTITY_ERROR_CODES (frozen)

`INVALID_ENTITY`, `INVALID_ACTIVE_VALUE`, `INVALID_TARGET`, `UNKNOWN_ENTITY`, `ENTITY_RELEASED`, `ENTITY_DESTROYED`, `FOREIGN_ENTITY`, `INVALID_STATE`, `MANAGER_DISPOSED`.

## EntityDiagnosticsSnapshot (frozen)

| Field | Type | Description |
|---|---|---|
| `state` | string | Entity manager lifecycle state |
| `entityCount` | integer >= 0 | Live entities |
| `activeCount` | integer >= 0 | Live active entities |
| `inactiveCount` | integer >= 0 | Live inactive entities |
| `lastOperation` | frozen object or null | `{ sequence, operation, targetId, outcome, code, phase, field }` |
| `lastFailure` | frozen object or null | Same stable shape |

## Rules

- `setActive(id, true/false)` requires strict boolean; id must resolve to live manager-owned entity.
- Repeated identical transitions do not change diagnostics counters other than the last operation record.
- `isActive` is observational; invalid targets throw stable errors rather than returning a fallback.
- Scene suspend/resume and engine pause/resume do not mutate `active`.
- Destruction retires the id; disposal is terminal and diagnostics remain readable.
