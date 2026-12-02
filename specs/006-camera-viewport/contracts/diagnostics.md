# Diagnostics Contract: Camera and Viewport

## Surface

| Member | Signature | Behavior |
|---|---|---|
| Manager diagnostics | `manager.diagnostics` | Read-only frozen snapshot of camera state |
| Engine access | `engine.cameras.diagnostics` | Same snapshot when a manager is attached; `engine.cameras` is `null` otherwise |

No camera fields are added to `engine.info`. The feature 001 diagnostic shape remains
unchanged.

## Snapshot fields

Fields appear in this exact order:

| Field | Type | Description |
|---|---|---|
| `state` | `CameraManagerState` | Current manager state; `DISPOSED` makes disposal observable |
| `cameraCount` | Integer | Number of live cameras; zero after disposal |
| `cameraIds` | Frozen `string[]` | Live camera identities in registration order; empty after disposal |
| `activeCameraId` | String \| `null` | Active live camera identity or `null` |
| `lastOperation` | Frozen operation record \| `null` | Latest recorded attempt |
| `lastFailure` | Frozen failure record \| `null` | Latest rejection |

The snapshot, arrays and nested records are deeply frozen. Diagnostics remain readable after
disposal. Reading diagnostics does not project a point, change active selection or invalidate
caller-held snapshots.

## Operation record fields

Fields appear in this exact order:

| Field | Type | Description |
|---|---|---|
| `sequence` | Monotonic integer | Increments once per recorded attempt |
| `operation` | String | Public operation name or `destroy`, `lifecycle`, `dispose` |
| `cameraId` | String \| `null` | Target identity when applicable |
| `outcome` | `success` \| `rejected` | Result of the attempt |
| `code` | String \| `null` | Camera error code on rejection; `null` on success |
| `phase` | String \| `null` | Failing phase on rejection; `null` on success |
| `field` | String \| `null` | Offending field on rejection; `null` on success |

## Failure record fields

Fields appear in this exact order:

| Field | Type | Description |
|---|---|---|
| `code` | String | Stable `CAMERA_ERROR_CODES` member |
| `message` | Human-readable string | Error message shown to the caller |
| `phase` | String | Failing operation phase |
| `field` | String | Offending field |
| `cameraId` | String \| `null` | Target identity when applicable |

## Recording rules

- Successful setters, bounds changes, active selection changes, point projections, destroy
  notifications, state-changing lifecycle transitions and disposal record operations.
- Successful identity, state, state-snapshot, active-camera identity and diagnostics reads do not
  record operations.
- Idempotent `attach()`, `suspend()` and `resume()` calls do not record operations.
- Rejected operations record both `lastOperation` and `lastFailure` with matching code, phase and
  field.
- Diagnostics are cached until an observable change and are rebuilt on the next read.
