# Camera Error Contract

Every camera rejection throws `CameraError` from `src/errors/CameraError.js`. It preserves the
`EngineError` shape and adds a frozen `field` value. Error codes are exposed through the frozen
`CAMERA_ERROR_CODES` enum.

## Codes

| Code | Trigger | Field |
|---|---|---|
| `INVALID_ENTITY` | Target is not a non-empty identity string, entity-like object or owned `Camera` handle | `target` |
| `UNKNOWN_CAMERA` | Identity has no live camera and was never destroyed | `target` |
| `DUPLICATE_CAMERA` | Identity already has a live or destroyed camera in this manager | `target` |
| `FOREIGN_CAMERA` | Target camera or entity-like value belongs to another manager | `target` |
| `CAMERA_DESTROYED` | Target identity or handle was previously destroyed | `target` |
| `INVALID_POSITION` | Position coordinate is not finite | `x` or `y` |
| `INVALID_ROTATION` | Rotation is not finite | `rotation` |
| `INVALID_ZOOM` | Zoom is not finite or is less than or equal to zero | `zoom` |
| `INVALID_VIEWPORT` | Viewport dimension is not finite or is less than or equal to zero | `width` or `height` |
| `INVALID_BOUNDS` | Bounds value is not a valid finite rectangle | `minX`, `minY`, `maxX` or `maxY` |
| `INVALID_POINT` | Projection or inversion point coordinate is not finite | `x` or `y` |
| `NO_ACTIVE_CAMERA` | Projection omits a target while active selection is `null` | `target` |
| `MANAGER_DISPOSED` | Mutating operation or projection other than repeated `dispose()` targets a disposed manager | `state` |
| `INVALID_TRANSITION` | Lifecycle transition is not allowed | `state` |

## Shape

`CameraError` exposes `name`, `code`, `message`, `phase`, `field`, `details` and the existing
`EngineError` diagnostic properties. `phase` is the public operation name such as `register`,
`setZoom`, `setBounds`, `worldToScreen`, `screenToWorld`, `lifecycle` or `dispose`.

## Atomicity

Validation and target resolution happen before mutation. A rejected operation leaves all camera
values, bounds and active selection exactly as they were, records a failed operation and updates
`lastFailure` with the same code, phase, field and target identity.
