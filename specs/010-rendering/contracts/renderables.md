# Renderables Contract

Definitions are validated atomically before registration. Unknown fields are rejected.

## Common fields

| Field | Type | Default | Rule |
|---|---|---|---|
| `id` | positive integer | assigned | Monotonic, never reused; immutable |
| `name` | string or null | `null` | Optional, trimmed non-empty, unique among live renderables; immutable |
| `owner` | opaque | required | Stored as-is, not deep-cloned; immutable |
| `type` | `RenderableType` | required | Enum; immutable |
| `space` | `RenderSpace` | `WORLD` | Enum; mutable |
| `layer` | integer | `0` | Finite integer; mutable |
| `zIndex` | number | `0` | Finite number; mutable |
| `visible` | boolean | `true` | Boolean; mutable |
| `x` | number | required | Finite; mutable |
| `y` | number | required | Finite; mutable |

## Type-specific fields

### RECTANGLE

- `width` > 0 finite, `height` > 0 finite
- `fill`: string or `null`, default `#000000`
- `stroke`: string or `null`, default `null`
- `lineWidth`: finite > 0, default `1`

### CIRCLE

- `radius` > 0 finite
- `fill`: string or `null`, default `#000000`
- `stroke`: string or `null`, default `null`
- `lineWidth`: finite > 0, default `1`

For shapes, at least one of `fill` and `stroke` must be non-null.

### IMAGE

- `width` > 0 finite, `height` > 0 finite
- `source`: one of an owned `Asset` handle, a positive integer asset id, or a trimmed non-empty asset name
- Invalid source shapes reject `INVALID_RENDERABLE_VALUE` with `field: "source"`
- Unloaded, missing, released, destroyed, or unresolvable valid sources skip at draw time and increment `skippedLastFrame`

### TEXT

- `text`: string
- `font`: trimmed non-empty string, default `10px sans-serif`
- `color`: trimmed non-empty string, default `#000000`
- `align`: `left`, `center`, `right`, `start`, or `end`; default `left`
- `baseline`: `top`, `hanging`, `middle`, `alphabetic`, `ideographic`, or `bottom`; default `alphabetic`
- `maxWidth`: finite > 0 or `null`, default `null`

## Ordering

Eligible visible renderables sort by:

1. `layer` ascending
2. `zIndex` ascending
3. stable registration order ascending

`space` does not change the sort key.

## Eligibility

A renderable is eligible when it is live, `visible === true`, and drawable. There is no viewport/frustum culling in this increment. Invisible renderables are excluded from both `drawnLastFrame` and `skippedLastFrame`. A live visible `IMAGE` with an unresolved source is eligible but skipped and counted in `skippedLastFrame`.

## Spaces

- `WORLD`: apply the active camera transform; if no active camera, use identity (screen point equals world point, scale `1`).
- `SCREEN`: ignore camera transform; draw in viewport coordinates.

Projection reuses the canonical 006 rule from `specs/006-camera-viewport/contracts/math.md`: for camera center `C`, rotation `r`, zoom `z`, viewport `{ width: w, height: h }`, and point `P`:

```text
offset = rotate(-r, { x: P.x - C.x, y: P.y - C.y })
screen = { x: w / 2 + z * offset.x, y: h / 2 + z * offset.y }
```

`WORLD` width, height, and radius are multiplied by `z`. Renderable rotation is out of scope.

## Validation and patching

- Invalid definitions/patches reject with stable `RenderError`; no partial mutation or registration.
- Mutable patch fields: `space`, `layer`, `zIndex`, `visible`, `x`, `y`, and type-specific fields.
- Immutable fields: `id`, `name`, `owner`, `type`; attempting to patch them rejects `INVALID_PATCH_FIELD`.
- Unknown patch fields reject `INVALID_PATCH_FIELD`.
- Only `fill`, `stroke`, and `maxWidth` accept `null`; other null field values reject `INVALID_RENDERABLE_VALUE`.
- A successful patch returns a new frozen snapshot and records the operation.
