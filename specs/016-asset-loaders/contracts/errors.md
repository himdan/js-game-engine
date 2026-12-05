# Asset Error Contract

`AssetError` extends `Error` with frozen fields `name`, `code`, `message`, `details`, `phase`, `field`.

| Code | Meaning |
|---|---|
| `INVALID_KEY` | Key is not a trimmed non-empty string |
| `INVALID_ADAPTER` | Adapter shape/capabilities invalid |
| `NO_LOADER` | No adapter registered for kind |
| `CAPABILITY_UNAVAILABLE` | Required injected capability missing |
| `LOAD_FAILED` | Capability rejected or failed |
| `PARSE_FAILED` | JSON text could not be parsed |
| `DEPENDENCY_CYCLE` | Dependency graph contains a cycle |
| `MISSING_DEPENDENCY` | Dependency key is not registered/cached |
| `DUPLICATE_ADAPTER` | Adapter replacement attempted while in flight |
| `INVALID_STATE` | Operation invalid for manager lifecycle state |
| `MANAGER_DISPOSED` | Manager disposed |
| `FOREIGN_MANAGER` | Handle/key belongs to another manager |

Stable phases include `registerAdapter`, `setCapabilities`, `load`, `unload`, `resolve`, `dispose`. Rejections commit no cache, progress, or dependency state changes except documented failure diagnostics.
