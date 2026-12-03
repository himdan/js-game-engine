# Diagnostics Contract: Asset Loading

## Surface

| Member | Signature | Behavior |
|---|---|---|
| Manager diagnostics | `manager.diagnostics` | Read-only frozen snapshot of asset manager state |
| Engine access | `engine.assets.diagnostics` | Same snapshot when a manager is attached; `engine.assets` is `null` otherwise |

No asset fields are added to `engine.info`. The feature 001 diagnostic shape remains unchanged.

## Snapshot fields

Fields appear in this exact order:

| Field | Type | Description |
|---|---|---|
| `state` | `AssetManagerState` | Current manager state; `DISPOSED` makes disposal observable |
| `assetCount` | Integer | Number of active assets; zero after disposal |
| `assetIds` | Frozen `number[]` | Active asset identities in registration order; empty after disposal |
| `lastOperation` | Frozen operation record or `null` | Latest recorded attempt |
| `lastFailure` | Frozen failure record or `null` | Latest rejection |

The snapshot, arrays and nested records are deeply frozen. Diagnostics remain readable after
disposal. Reading diagnostics does not start work, settle work, change asset state or invalidate
caller-held snapshots.

## Operation record fields

Fields appear in this exact order:

| Field | Type | Description |
|---|---|---|
| `sequence` | Monotonic integer | Increments once per recorded attempt |
| `operation` | String | Public operation name or `lifecycle`, `dispose`, `load` or `settle` |
| `assetId` | Integer \| `null` | Target identity when applicable |
| `outcome` | `success` \| `rejected` | Result of the attempt |
| `code` | String \| `null` | Asset error code on rejection; `null` on success |
| `phase` | String \| `null` | Failing phase on rejection; `null` on success |
| `field` | String \| `null` | Offending field on rejection; `null` on success |

## Failure record fields

Fields appear in this exact order:

| Field | Type | Description |
|---|---|---|
| `code` | String | Stable `ASSET_ERROR_CODES` member or caller-supplied non-empty code |
| `message` | String | Human-readable failure or error message |
| `phase` | String | Operation phase that produced the failure |
| `field` | String \| `null` | Offending field for rejections; `null` for caller-supplied failures without one |
| `assetId` | Integer \| `null` | Target identity when applicable |

## Recording rules

- Successful registrations, load requests, completions, failures, releases, state-changing lifecycle
  transitions and disposal record operations.
- Successful identity, state, state-snapshot, `hasAsset` and diagnostics reads do not record
  operations.
- Idempotent `attach()`, `suspend()`, `resume()` and repeated `dispose()` calls do not record
  operations.
- Ignored completions and failures for unknown, retired or settled assets do not record operations.
- Rejected operations record both `lastOperation` and `lastFailure` with matching code, phase and
  field.
- Caller-supplied failures update the asset's state snapshot but do not update `lastFailure`;
  `lastFailure` retains the latest rejected operation.
- Diagnostics are cached until an observable change and are rebuilt on the next read.
