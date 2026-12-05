# Entity Activation API Contract

## Additive public exports

| Export | Kind | Purpose |
|---|---|---|
| `EntityError` | class | Stable entity error |
| `ENTITY_ERROR_CODES` | frozen enum | Stable error codes |
| Activation helpers | functions/constants | Documented in `data-model.md` and index exports |

Existing 004 exports remain unchanged.

## EntityManager additions

| Member | Signature | Behavior |
|---|---|---|
| Set active | `manager.setActive(id, active)` | Strict boolean; validates atomically; returns frozen `EntitySnapshot` |
| Query | `manager.isActive(id)` | Returns boolean for live entity; throws on invalid target |
| Snapshot | `manager.getState(id)` | Existing 004 method now includes frozen `active` field |

## Rules

- New entities are active by default.
- Activation does not alter components, transforms, parent-child links, names, or ids.
- Parent deactivation does not cascade to children.
- Destroyed, foreign, and unknown ids reject with distinct stable codes.
- Repeated identical `setActive` calls are idempotent.
- `engine.info` is unchanged.
