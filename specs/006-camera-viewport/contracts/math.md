# Camera Math Contract

This contract defines the only projection rules in this increment. `src/camera/CameraMath.js`
is the canonical implementation authority. No renderer, input tool or game code may reinterpret
these rules.

## Rotation convention

Rotation is a finite number of radians using the same orientation as transform management:

```text
rotate(theta, point) = {
  x: point.x * cos(theta) - point.y * sin(theta),
  y: point.x * sin(theta) + point.y * cos(theta)
}
```

A positive camera rotation counter-rotates the world on screen because forward projection uses
the negative camera angle.

## World to screen

Given camera center `C = { x, y }`, rotation `r`, zoom `z > 0`, viewport `{ width: w, height: h }`
and a finite world point `P`:

```text
offset  = rotate(-r, { x: P.x - C.x, y: P.y - C.y })
screen  = { x: w / 2 + z * offset.x, y: h / 2 + z * offset.y }
```

A world point equal to the camera center projects to `{ x: w / 2, y: h / 2 }`. Projection is
independent of frame timing, renderer state and wall-clock time.

## Screen to world

Given a finite screen point `S`:

```text
offset = { x: (S.x - w / 2) / z, y: (S.y - h / 2) / z }
world  = { x: C.x + rotate(r, offset).x, y: C.y + rotate(r, offset).y }
```

For finite inputs and positive zoom, `screenToWorld(worldToScreen(P))` returns a point equivalent
to `P` within `1e-9` on each component.

## Snapshot rules

- Both directions return a newly created frozen `{ x, y }` point.
- Earlier returned points never change when camera state changes.
- No matrix, camera handle, entity reference or manager reference is returned.
- Projection calls record an operation with field `cameraId`; calls without an active camera
  reject `NO_ACTIVE_CAMERA` with field `target`.

## Input validation

| Input | Rule | Failure code / field |
|---|---|---|
| Projection point `x` | Finite number | `INVALID_POINT` / `x` |
| Projection point `y` | Finite number | `INVALID_POINT` / `y` |
| Camera `position.x` | Finite number | `INVALID_POSITION` / `x` |
| Camera `position.y` | Finite number | `INVALID_POSITION` / `y` |
| Camera `rotation` | Finite number | `INVALID_ROTATION` / `rotation` |
| Camera `zoom` | Finite and greater than zero | `INVALID_ZOOM` / `zoom` |
| Camera viewport `width` | Finite and greater than zero | `INVALID_VIEWPORT` / `width` |
| Camera viewport `height` | Finite and greater than zero | `INVALID_VIEWPORT` / `height` |

Validation happens before target mutation and before a point result is returned.
