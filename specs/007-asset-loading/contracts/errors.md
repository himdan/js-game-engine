# Asset Error Contract

Every asset rejection throws `AssetError` from `src/errors/AssetError.js`. It preserves the
`EngineError` shape and adds a frozen `field` value. Error codes are exposed through the frozen
`ASSET_ERROR_CODES` enum.

## Codes

| Code | Trigger | Field |
|---|---|---|
| `INVALID_NAME` | Name is not a non-empty string after trimming | `name` |
| `INVALID_SOURCE` | Source is missing, `null`, empty text, or an empty array/map/set/plain object | `source` |
| `DUPLICATE_ASSET` | Active asset already uses the logical name | `name` |
| `INVALID_TARGET` | Target is not an owned `Asset` handle or a positive integer identity | `target` |
| `UNKNOWN_ASSET` | Integer identity has no active or retired record in the manager | `target` |
| `FOREIGN_ASSET` | Target `Asset` handle belongs to another manager | `target` |
| `ASSET_RELEASED` | Target asset was explicitly released and its identity retired | `target` |
| `ASSET_DESTROYED` | Target asset was destroyed by manager disposal | `target` |
| `ALREADY_LOADING` | Load requested after any earlier load request or after settlement | `target` |
| `INVALID_FAILURE` | Failure is not a non-empty string or failure-like object with non-empty string `code` and `message` | `failure` |
| `MANAGER_DISPOSED` | Mutating operation other than repeated `dispose()` targets a disposed manager | `state` |
| `INVALID_TRANSITION` | Lifecycle transition is not allowed | `state` |

A target explicitly released by `release()` uses `ASSET_RELEASED`; a record invalidated by manager
disposal uses `ASSET_DESTROYED`. “Retired” covers both conditions.

## Shape

`AssetError` exposes `name`, `code`, `message`, `phase`, `field`, `details` and the existing
`EngineError` diagnostic properties. `phase` is the public operation name such as `register`,
`requestLoad`, `complete`, `fail`, `release`, `getState`, `lifecycle` or `dispose`. `details` is
frozen and carries stable, non-sensitive context such as the offending value kind or target identity.

## Atomicity

Validation and target resolution happen before mutation. A rejected operation leaves all asset
records, results, failures and identities exactly as they were, records a rejected operation and
updates `lastFailure` with the same code, phase, field and target identity. Ignored late completions
are not rejections and do not record operations or failures.
