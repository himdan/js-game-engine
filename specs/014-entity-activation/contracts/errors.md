# Entity Error Contract

`EntityError` extends `Error` with frozen fields `name`, `code`, `message`, `details`, `phase`, `field`.

| Code | Meaning |
|---|---|
| `INVALID_ENTITY` | Entity definition/shape invalid |
| `INVALID_ACTIVE_VALUE` | `active` is not a strict boolean |
| `INVALID_TARGET` | Target is not a valid id/handle |
| `UNKNOWN_ENTITY` | No live entity for id |
| `ENTITY_RELEASED` | Entity was explicitly released |
| `ENTITY_DESTROYED` | Entity was destroyed |
| `FOREIGN_ENTITY` | Entity belongs to another manager |
| `INVALID_STATE` | Operation invalid for lifecycle state |
| `MANAGER_DISPOSED` | Manager disposed |

Stable phases include `setActive`, `isActive`, `getState`, `destroy`, and `dispose`. Rejections commit no entity state changes except documented failure diagnostics.
