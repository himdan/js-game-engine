# Diagnostics Contract: Entity and Component System

## Surface

| Member | Signature | Behavior |
|---|---|---|
| Manager diagnostics | `manager.diagnostics` | Read-only frozen snapshot of entity state |
| Engine access | `engine.entities.diagnostics` | Same snapshot when a manager is attached; `engine.entities` is `null` otherwise |

No entity fields are added to `engine.info`. The feature 001 diagnostic shape remains
unchanged.

## Snapshot fields

| Field | Type | Description |
|---|---|---|
| `state` | `EntityManagerState` | Current manager state; `DISPOSED` makes disposal observable |
| `entityCount` | Integer | Number of live entities; zero after disposal |
| `entityIds` | Frozen `string[]` | Live identities in creation order; empty after disposal |
| `componentCount` | Integer | Total components attached to live entities; zero after disposal |
| `lastOperation` | Frozen operation record \| `null` | Latest attempted mutation or query |
| `lastReleaseFailure` | Frozen release failure record \| `null` | Latest contained callback failure |

The whole snapshot, its arrays and its nested records are frozen. A getter may return a
cached object until the next observable change; consumers must not rely on object identity
across changes. Component values are never included in diagnostics.

## Operation record fields

| Field | Type | Description |
|---|---|---|
| `sequence` | Monotonic count | Increases once per recorded operation attempt |
| `operation` | String | `create`, `attach`, `get`, `remove`, `destroy`, `query`, `dispose` or `lifecycle` |
| `entityId` | String \| `null` | Target identity when applicable |
| `componentName` | String \| `null` | Target component name when applicable |
| `outcome` | `success` \| `rejected` | Result of the attempt |
| `code` | String \| `null` | Error code on rejection; `null` on success |
| `phase` | String \| `null` | Failing phase on rejection; `null` on success |
| `field` | String \| `null` | Offending field such as `componentName`, `value` or `target` |

Successful entity and component reads do not create records; rejected reads do. A query with
no matches still creates a successful record. A contained release failure does not change
the operation outcome.

## Release failure record fields

| Field | Type | Description |
|---|---|---|
| `code` | String | Always `RELEASE_FAILED` |
| `message` | Human-readable string | Message from the original callback failure |
| `phase` | String | Always `release` |
| `entityId` | String | Entity whose component failed to release |
| `componentName` | String | Component whose callback failed |
| `notification` | `release` \| `dispose` | Callback that threw |

Only the latest release failure is retained. It does not replace `lastOperation`.

## Observational guarantees

Reading diagnostics MUST NOT:

- change manager or entity state;
- create, destroy or alter entities or components;
- call a release callback;
- append to the operation log used by tests;
- query the clock, browser or network;
- grow an event history.

Diagnostics remain readable after manager disposal. In that state they report `state:
'DISPOSED'`, `entityCount: 0`, an empty `entityIds` array, `componentCount: 0`, and any
retained latest operation or release failure record.
