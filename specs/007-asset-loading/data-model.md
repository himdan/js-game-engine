# Data Model: Asset Loading

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Research**: [research.md](./research.md)

## Overview

Asset loading adds one manager-owned registry of opaque asset records. Callers supply logical names, source references, results and failures. The manager owns identity, lifecycle metadata, diagnostics and snapshot stability. No entity, component, renderer, scene, input, DOM, network, file-format or wall-clock model is introduced.

## Enumerations

### AssetState

| Value | Meaning | Allowed transitions |
|-------|---------|---------------------|
| `PENDING` | Registered but no load has been requested | `LOADING`, destroyed on release/disposal |
| `LOADING` | A load was requested and completion is outstanding | `LOADED`, `FAILED`, ignored after release; rejected after manager disposal |
| `LOADED` | A result was accepted | Failure ignored; released on request or disposal |
| `FAILED` | A failure record was accepted | Failure ignored; released on request or disposal |

State values are frozen strings. Reads do not advance state.

### AssetManagerState

| Value | Meaning |
|-------|---------|
| `DETACHED` | Manager exists but has not been attached to an engine |
| `ACTIVE` | Manager is usable; engine is initialized, running or resumed |
| `SUSPENDED` | Manager remains usable while engine is paused, stopped or hidden |
| `DISPOSED` | Terminal state; mutating operations other than repeated `dispose()` reject and diagnostics remain readable |

`DISPOSED` is terminal. Repeated `dispose()` is idempotent.

## Entities

### Asset

Manager-owned record for one opaque load request.

| Field | Type | Owner | Validation / rule |
|-------|------|-------|-------------------|
| `id` | integer | Manager | Manager-scoped, monotonically increasing, never reused |
| `name` | non-empty string | Caller value, manager-owned metadata | Trimmed non-empty; unique per manager; case-sensitive |
| `source` | opaque reference | Caller | Required, non-empty for strings/arrays/maps/sets; never cloned, frozen or interpreted |
| `state` | `AssetState` | Manager | Starts `PENDING`; changes only through load, completion, failure, release or disposal |
| `result` | opaque reference or `null` | Caller | Initially `null`; accepted once on `complete`; never cloned or frozen |
| `failure` | frozen record or `null` | Manager | Initially `null`; accepted once on `fail` |
| `released` | boolean | Manager | `false` until explicit release or disposal; explicit release retires the record, disposal destroys it, and retired or destroyed records are no longer active |

Internal records are never returned directly. Reads produce snapshots.

### AssetHandle

Opaque, frozen manager-issued handle used for later operations.

| Field | Type | Rule |
|-------|------|------|
| `id` | integer | Matches the record identity |
| `name` | string | Snapshot of the registered logical name |
| `owner` | hidden | Private link to the issuing manager; never exposed in reads |

Handles from another manager are foreign and reject. Handles for released, disposal-destroyed or unknown records reject. Handles are frozen manager-owned metadata and cannot be mutated by callers.

### AssetSnapshot

Frozen, on-demand read view of one record.

| Field | Type | Rule |
|-------|------|------|
| `id` | integer | Copied from record |
| `name` | string | Copied from record |
| `source` | opaque reference | Original caller-supplied reference; not copied or frozen |
| `state` | `AssetState` | Copied from record at read time |
| `result` | opaque reference or `null` | Original caller-supplied result reference; not copied or frozen |
| `failure` | frozen failure record or `null` | Manager-owned failure metadata, deeply frozen |

Snapshots are immutable manager-owned metadata except for the two opaque caller references. Later manager mutation never mutates an earlier snapshot. Released or disposal-destroyed records are not active and cannot be read into a new snapshot; snapshots already returned remain unchanged.

### FailureRecord

Frozen manager-owned diagnostic detail for a failed load.

Fields appear in this exact order:

| Field | Type | Rule |
|-------|------|------|
| `code` | string | Stable `ASSET_ERROR_CODES` value or caller-supplied non-empty code |
| `message` | string | Non-empty string |
| `phase` | string | Public operation phase that produced the failure |
| `field` | string or `null` | Field associated with the failure or `null` |
| `assetId` | integer or `null` | Target asset identity when applicable |

### AssetOperationRecord

Frozen record of the most recent recorded manager operation.

Fields appear in this exact order:

| Field | Type | Rule |
|-------|------|------|
| `sequence` | monotonic integer | Increments once per recorded attempt |
| `operation` | string | Public operation name or `lifecycle`, `dispose`, `load` or `settle` |
| `assetId` | integer or `null` | Target asset identity when applicable |
| `outcome` | `success` or `rejected` | Result of the attempt |
| `code` | string or `null` | Asset error code on rejection; `null` on success |
| `phase` | string or `null` | Failing phase on rejection; `null` on success |
| `field` | string or `null` | Offending field on rejection; `null` on success |

### AssetDiagnosticsSnapshot

Frozen on-demand view of manager health.

| Field | Type | Rule |
|-------|------|------|
| `state` | `AssetManagerState` | Current manager state |
| `assetCount` | integer | Number of active records |
| `assetIds` | frozen integer array | Active identities in registration order |
| `lastOperation` | frozen operation record or `null` | Latest recorded operation |
| `lastFailure` | frozen failure record or `null` | Latest recorded failure |

Diagnostics reads never record operations and remain available after disposal.

## Relationships

- An `AssetManager` owns zero or more active `Asset` records and retains retired identities without exposing them in diagnostics.
- Each `Asset` yields one frozen `AssetHandle` at registration and many `AssetSnapshot` values over time.
- Each `Asset` has at most one `result` and one `failure`; completion and failure are mutually exclusive after the first accepted terminal outcome.
- An `Engine` may attach at most one `AssetManager` while `CREATED`; engine lifecycle calls observe or transition the manager but never mutate asset records.
- The renderer, scenes, input, entities, transforms, cameras and game objects have no ownership or observation relationship with assets.

## State Transitions

```text
register -> PENDING
requestLoad(PENDING) -> LOADING
complete(LOADING, result) -> LOADED
fail(LOADING, failure) -> FAILED
release(PENDING|LOADING|LOADED|FAILED) -> released/retired
dispose(any) -> DISPOSED with no active records
```

Invalid transitions reject with `AssetError` before mutation and record last failure and last operation. Late completion for released, unknown or settled targets is ignored without recreating records; a completion delivered to a disposed manager rejects `MANAGER_DISPOSED` without recreating records. Disposal destroys records and sets `released`.

## Validation Rules

- Name must be a non-empty string after trimming; duplicate active names reject.
- Source must be present and non-empty; empty strings, arrays, maps, sets and plain objects reject. Other object references are accepted opaquely.
- Target must be a frozen `Asset` handle created by the receiving manager or its positive integer identity; malformed, foreign, released, disposal-destroyed and unknown targets reject, and unknown integer identities reject `UNKNOWN_ASSET`.
- `requestLoad` accepts only `PENDING`; `complete` and `fail` accept only `LOADING`.
- Result may be any caller value, including `null`; failure must be a non-empty string or a plain object with a non-empty `code` and `message`.
- Rejected operations are atomic: no record, result, failure, identity, state, operation record or failure record changes except diagnostics for the rejection itself.
- Reads never mutate state, create work, record operations or alter diagnostics.
- Disposal is terminal and idempotent; mutating operations after disposal reject while already-returned snapshots and diagnostics remain readable, and new `getState` calls on disposal-destroyed targets reject.
