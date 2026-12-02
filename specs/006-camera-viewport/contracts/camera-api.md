# Camera API Contract

The camera API is the public surface game code uses to register orthographic 2D cameras,
configure framing and convert point coordinates between world and screen space. It defines no
rendering, input, animation, physics or scene behavior and exposes no matrix in this increment.

## Exported surface

| Export | Kind | Purpose |
|---|---|---|
| `Camera` | Class | Opaque identity holder with read-only entity identity and state |
| `CameraManager` | Class | Registry, active camera owner, bounds owner, point resolver, lifecycle owner and diagnostics publisher |
| `CameraState` | Frozen enum | `LIVE`, `DESTROYED` |
| `CameraManagerState` | Frozen enum | `DETACHED`, `ACTIVE`, `SUSPENDED`, `DISPOSED` |
| `CameraDiagnostics` | Class | Read-only snapshot builder; normally accessed through `manager.diagnostics` |
| `CameraError` | Error class | Camera-specific failure carrying the `EngineError` shape |
| `CAMERA_ERROR_CODES` | Frozen enum | Stable error codes for programmatic handling |

All getters are read-only. Arrays, nested records and points in diagnostics and state snapshots
are deeply frozen. No matrix, live camera record, entity reference or manager reference is
exposed from a read.

## Manager states

| State | Meaning |
|---|---|
| `DETACHED` | Constructed but not attached to an engine; operations are available |
| `ACTIVE` | Attached and running |
| `SUSPENDED` | Engine paused or stopped; reads and projections remain available |
| `DISPOSED` | Terminal; mutating operations and projections reject, diagnostics remain readable |

`attach()` is idempotent in `ACTIVE` and `SUSPENDED`. `suspend()` is idempotent in `SUSPENDED`.
`resume()` is idempotent in `ACTIVE`. Other invalid transitions reject `INVALID_TRANSITION`.

## Registry methods

| Member | Signature | Behavior |
|---|---|---|
| Register | `register(entity)` | Accepts a non-empty identity string or an entity-like object with `id`; creates one live `Camera`; the first registration auto-activates that camera; later registrations leave active selection unchanged |
| Identity list | `cameraIds` | Frozen array of live camera identities in registration order |
| Has camera | `hasCamera(target)` | Returns `true` only for a live camera owned by this manager |
| State snapshot | `getState(target?)` | Returns a frozen `{ position, rotation, zoom, viewport, bounds }` snapshot; omitted target means active camera and rejects `NO_ACTIVE_CAMERA` when none is active |
| Active camera | `getActive()` | Returns the active opaque `Camera` handle or `null` |
| Diagnostics | `diagnostics` | Frozen diagnostics snapshot; readable after disposal |

Registering a duplicate live or destroyed identity rejects `DUPLICATE_CAMERA`. A `Camera` handle
from another manager rejects `FOREIGN_CAMERA`. A destroyed camera rejects `CAMERA_DESTROYED`.
An unknown identity rejects `UNKNOWN_CAMERA`. An invalid target rejects `INVALID_ENTITY`.

## Value setters

| Member | Signature | Behavior |
|---|---|---|
| Position | `setPosition(target, x, y)` | Replaces both finite coordinates together |
| Rotation | `setRotation(target, radians)` | Replaces finite radians using the transform rotation convention |
| Zoom | `setZoom(target, zoom)` | Replaces zoom with a finite number greater than zero |
| Viewport | `setViewport(target, width, height)` | Replaces both finite dimensions greater than zero |
| Bounds | `setBounds(target, bounds)` | Replaces optional bounds; `null` is equivalent to `clearBounds()` |
| Clear bounds | `clearBounds(target)` | Removes bounds without changing stored camera values |
| Set active | `setActive(target)` | Selects one live camera owned by this manager |
| Clear active | `clearActive()` | Clears active selection; explicit target projections remain available |

Every setter validates all inputs before mutation. A rejected setter leaves all camera values,
bounds and active selection unchanged and reports a stable code, phase and field.

## Projection methods

| Member | Signature | Behavior |
|---|---|---|
| World to screen | `worldToScreen(point, target?)` | Accepts finite point-like `{ x, y }` and returns a newly frozen screen point |
| Screen to world | `screenToWorld(point, target?)` | Accepts finite point-like `{ x, y }` and returns a newly frozen world point |

When `target` is omitted, the active camera is used; with no active camera, the call rejects
`NO_ACTIVE_CAMERA`. An explicit target works even when active selection is cleared. Projection
rules are defined in [`math.md`](./math.md); bounds effects are defined in [`bounds.md`](./bounds.md).

## Lifecycle and observer methods

| Member | Signature | Behavior |
|---|---|---|
| Attach | `attach()` | Moves `DETACHED` to `ACTIVE`; idempotent in `ACTIVE`/`SUSPENDED` |
| Suspend | `suspend()` | Moves `ACTIVE` to `SUSPENDED`; idempotent in `SUSPENDED` |
| Resume | `resume()` | Moves `SUSPENDED` to `ACTIVE`; idempotent in `ACTIVE` |
| Dispose | `dispose()` | Terminal; clears all live cameras, bounds and active selection on first call; repeated calls are idempotent and record no second disposal |
| Entity destroyed | `onEntityDestroyed(entityId)` | Removes the matching camera; promotes the first remaining camera in registration order if the destroyed camera was active |
| Entity manager disposed | `onEntityManagerDisposed()` | Unlinks the entity observer only |

Camera reads and projections remain available while `SUSPENDED`. After `DISPOSED`, only `state`,
`cameraIds` (empty) and `diagnostics` remain readable.
