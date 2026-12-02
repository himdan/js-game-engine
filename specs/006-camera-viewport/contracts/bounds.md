# Camera Bounds Contract

Bounds constrain the visible area of one camera. They are optional, deeply frozen and owned by
the camera manager. Bounds never affect camera rotation.

## Shape and validation

| Field | Rule | Failure code / field |
|---|---|---|
| `minX` | Finite number | `INVALID_BOUNDS` / `minX` |
| `minY` | Finite number | `INVALID_BOUNDS` / `minY` |
| `maxX` | Finite number and strictly greater than `minX` | `INVALID_BOUNDS` / `maxX` |
| `maxY` | Finite number and strictly greater than `minY` | `INVALID_BOUNDS` / `maxY` |

`setBounds(target, null)` is equivalent to `clearBounds(target)`. Invalid bounds reject before
camera values, bounds or active selection change.

## Clamping rule

When bounds exist, the stored camera center is adjusted after any position, zoom, viewport or
bounds change so the axis-aligned viewport rectangle fits inside bounds whenever possible:

```text
visibleWidth  = viewport.width / zoom
visibleHeight = viewport.height / zoom

if visibleWidth <= (maxX - minX):
  centerX = clamp(centerX, minX + visibleWidth / 2, maxX - visibleWidth / 2)
else:
  centerX = (minX + maxX) / 2

if visibleHeight <= (maxY - minY):
  centerY = clamp(centerY, minY + visibleHeight / 2, maxY - visibleHeight / 2)
else:
  centerY = (minY + maxY) / 2
```

Rotation is ignored by this adjustment as decided in the 2026-11-30 clarification. Rotating a
bounded camera in place therefore does not move its center.

## Timing and observability

- Clamping is applied immediately to the stored camera position when a relevant value changes.
- Projection and inversion read that stored position; they do not clamp again.
- `getState()` reports the clamped position and the active bounds.
- `clearBounds()` sets bounds to `null` and leaves the resulting stored position intact.
- Bounds changes record an operation with field `cameraId`; rejected bounds changes record the
  offending bounds field.
