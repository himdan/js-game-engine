# Asset API Contract

The asset API is the public surface game code uses to declare opaque asset requests, start
loading, record injected completions or failures, release resources and inspect state. It defines
no transport, file format, decoding, rendering, scene, input, browser or game-specific behavior.

## Exported surface

| Export | Kind | Purpose |
|---|---|---|
| `Asset` | Class | Frozen, opaque handle with read-only identity and logical name |
| `AssetManager` | Class | Registry, lifecycle owner, validation authority and diagnostics publisher |
| `AssetState` | Frozen enum | `PENDING`, `LOADING`, `LOADED`, `FAILED` |
| `AssetManagerState` | Frozen enum | `DETACHED`, `ACTIVE`, `SUSPENDED`, `DISPOSED` |
| `AssetDiagnostics` | Class | Read-only snapshot builder; normally accessed through `manager.diagnostics` |
| `AssetError` | Error class | Asset-specific failure carrying the `EngineError` shape |
| `ASSET_ERROR_CODES` | Frozen enum | Stable error codes for programmatic handling |

All getters are read-only. Manager-owned metadata in snapshots is deeply frozen. Source references
and load results are returned as the same references supplied by the caller and are neither copied
nor frozen by the asset layer.

## Manager states

| State | Meaning |
|---|---|
| `DETACHED` | Constructed but not attached; asset operations are available |
| `ACTIVE` | Attached and running |
| `SUSPENDED` | Engine paused or stopped; reads and operations remain available |
| `DISPOSED` | Terminal; mutating operations other than repeated `dispose()` reject, diagnostics remain readable |

`attach()` is idempotent in `ACTIVE` and `SUSPENDED`. `suspend()` is idempotent in `SUSPENDED`.
`resume()` is idempotent in `ACTIVE`. Other invalid transitions reject `INVALID_TRANSITION`.

## Registry methods

| Member | Signature | Behavior |
|---|---|---|
| Register | `register(name, source)` | Returns one frozen `Asset` handle with a manager-scoped integer identity and `PENDING` state; validates `name` and `source` before creating a record; duplicate active names reject `DUPLICATE_ASSET` |
| Identity list | `assetIds` | Frozen integer array of active asset identities in registration order |
| Has asset | `hasAsset(target)` | Returns `true` only for an active asset owned by this manager; never records an operation |
| State snapshot | `getState(target)` | Returns a frozen `{ id, name, source, state, result, failure }` snapshot for an active asset |
| Diagnostics | `diagnostics` | Frozen diagnostics snapshot; readable after disposal |

A target may be an `Asset` handle owned by the manager or its integer identity. A malformed target
rejects `INVALID_TARGET`, an unknown identity rejects `UNKNOWN_ASSET`, a handle from another manager
rejects `FOREIGN_ASSET`, a released target rejects `ASSET_RELEASED`, and a disposal-destroyed target
rejects `ASSET_DESTROYED`. Read methods never start work, settle work or record operations.

## Loading methods

| Member | Signature | Behavior |
|---|---|---|
| Request load | `requestLoad(target)` | Accepts only `PENDING`, changes state to `LOADING` immediately, and records the operation; any earlier load request or settled state rejects `ALREADY_LOADING` |
| Complete load | `complete(target, result)` | Accepts only `LOADING`; stores the supplied opaque result reference, changes state to `LOADED` and records the operation |
| Fail load | `fail(target, failure)` | Accepts only `LOADING`; stores a frozen failure record, changes state to `FAILED` and records the operation |
| Release | `release(target)` | Removes the asset from active tracking, keeps a retired identity, clears its held result and failure, records the operation and rejects later use of the target |

`complete` and `fail` are idempotently ignored for unknown, released or already settled assets: no
record is created, no state changes and no operation is recorded. On a disposed manager, `complete`
and `fail` reject `MANAGER_DISPOSED` with no state change. Completion and failure are observed only
by reading `getState(target)`; this increment has no callback, promise, observer or separate
completion-delivery API.

The `failure` argument must be a non-empty string or a frozen/plain failure-like object with a
non-empty string `code` and `message`; optional `field` and `details` may be supplied. Invalid
failure input rejects `INVALID_FAILURE` before any state change.

## Lifecycle methods

| Member | Signature | Behavior |
|---|---|---|
| Attach | `attach()` | Moves `DETACHED` to `ACTIVE`; idempotent in `ACTIVE`/`SUSPENDED` |
| Suspend | `suspend()` | Moves `ACTIVE` to `SUSPENDED`; idempotent in `SUSPENDED` |
| Resume | `resume()` | Moves `SUSPENDED` to `ACTIVE`; idempotent in `ACTIVE` |
| Dispose | `dispose()` | Terminal; clears all records, results and failures on the first call; repeated calls are idempotent and record no second disposal |

Asset reads and operations remain available while `DETACHED` or `SUSPENDED`. After `DISPOSED`, the
manager `state`, empty `assetIds` and `diagnostics` remain readable; snapshots already returned remain
unchanged, while new `getState(target)` calls reject `ASSET_DESTROYED`.

## State snapshot

Fields appear in this exact order:

| Field | Type | Description |
|---|---|---|
| `id` | integer | Manager-scoped asset identity |
| `name` | string | Registered logical name |
| `source` | opaque reference | Same reference supplied at registration |
| `state` | `AssetState` | Current lifecycle state |
| `result` | opaque reference or `null` | Same result reference supplied to `complete`, or `null` |
| `failure` | frozen failure record or `null` | Manager-owned failure metadata, or `null` |

A successful operation followed by a later operation does not invalidate an earlier snapshot. Only
manager-owned metadata in that snapshot is frozen; the opaque `source` and `result` references are
caller-owned and must remain unchanged when read through repeated snapshots over unchanged state.
