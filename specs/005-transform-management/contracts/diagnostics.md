# Diagnostics Contract: Transform Management

## Surface

| Member | Signature | Behavior |
|---|---|---|
| Manager diagnostics | `manager.diagnostics` | Read-only frozen snapshot of transform state |
| Engine access | `engine.transforms.diagnostics` | Same snapshot when a manager is attached; `engine.transforms` is `null` otherwise |

No transform fields are added to `engine.info`. The feature 001 diagnostic shape remains
unchanged.

## Snapshot fields

| Field | Type | Description |
|---|---|---|
| `state` | `TransformManagerState` | Current manager state; `DISPOSED` makes disposal observable |
| `transformCount` | Integer | Number of live transforms; zero after disposal |
| `transformIds` | Frozen `string[]` | Live transform identities in registration order; empty after disposal |
| `rootIds` | Frozen `string[]` | Live identities with `parentId === null`, in registration order |
| `relationships` | Frozen array | Frozen entries with exactly `entityId`, `parentId` and `children`, in registration order |
| `lastOperation` | Frozen operation record \| `null` | Latest recorded attempt, successful or rejected |
| `lastFailure` | Frozen failure record \| `null` | Latest rejected attempt |

The whole snapshot, its arrays, its relationship entries and its nested records are frozen. A
getter may return a cached object until the next observable change; consumers must not rely on
object identity across changes. Local values, world snapshots and internal parent maps are never
included in diagnostics.

## Relationship entry fields

| Field | Type | Description |
|---|---|---|
| `entityId` | String | Identity of the described live transform |
| `parentId` | String \| `null` | Parent identity or `null` for a root |
| `children` | Frozen `string[]` | Direct child identities in registration order |

One entry exists per live transform; destroyed and disposed transforms are omitted.

## Operation record fields

| Field | Type | Description |
|---|---|---|
| `sequence` | Monotonic count | Increases once per recorded attempt, starting at `1` |
| `operation` | String | `register`, `setPosition`, `setRotation`, `setScale`, `setParent`, `clearParent`, `getLocal`, `getParent`, `getChildren`, `getWorld`, `destroy`, `lifecycle` or `dispose` |
| `entityId` | String \| `null` | Target identity when applicable; `null` for a pure lifecycle transition |
| `parentId` | String \| `null` | Resulting parent identity for parent operations; otherwise `null` |
| `outcome` | `success` \| `rejected` | Result of the attempt |
| `code` | String \| `null` | Error code on rejection; `null` on success |
| `phase` | String \| `null` | Failing phase on rejection; `null` on success |
| `field` | String \| `null` | Offending field such as `target`, `x`, `scale`, `parentId` or `state`; `null` on success |

Successful setters, parent changes, `getWorld` reads, internal `destroy` notifications and
state-changing lifecycle transitions create successful records. An idempotent lifecycle call that
does not change state does not create a record. Successful `getLocal`, `getParent`,
`getChildren`, `hasTransform`, `state`, `transformIds` and `diagnostics` reads do not create
records. Every rejected operation creates a rejected record, including rejected reads.

## Failure record fields

| Field | Type | Description |
|---|---|---|
| `code` | String | Stable code from `TRANSFORM_ERROR_CODES` |
| `message` | Human-readable string | Message carried by the thrown `TransformError` |
| `phase` | String | Calling operation that failed |
| `field` | String | Offending field from `target`, `x`, `y`, `rotation`, `scale`, `parentId` or `state` |
| `entityId` | String \| `null` | Target identity when applicable |
| `parentId` | String \| `null` | Proposed parent identity when applicable |

Only the latest failure is retained. Every rejection updates both `lastOperation` (with
`outcome: 'rejected'`) and `lastFailure`; a later success updates `lastOperation` but leaves
`lastFailure` intact.

## Observational guarantees

Reading diagnostics MUST NOT:

- change manager or transform state;
- create, destroy, reparent or alter transforms;
- change local values or world snapshots returned earlier;
- resolve or cache a hierarchy in a way visible to callers;
- append to the operation log used by tests;
- query the clock, browser or network;
- grow an event history.

Diagnostics remain readable after manager disposal. In that state they report `state:
'DISPOSED'`, `transformCount: 0`, empty `transformIds`, empty `rootIds`, an empty
`relationships` array, a retained `lastOperation` record for the successful `dispose`, and any
`lastFailure` retained from before disposal.
