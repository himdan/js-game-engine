# Rendering Extension Error Contract

Errors retain the 010 `RenderError` shape: frozen `name`, `code`, `message`, `details`, `phase`, `field`.

New stable field-level cases use existing codes where possible:

| Condition | Code | Field |
|---|---|---|
| `opacity` out of `[0,1]` or non-finite | `INVALID_RENDERABLE_VALUE` | `opacity` |
| `scaleX`/`scaleY` non-finite or <= 0 | `INVALID_RENDERABLE_VALUE` | `scaleX` / `scaleY` |
| `rotation` non-finite | `INVALID_RENDERABLE_VALUE` | `rotation` |
| Sprite frame origin negative/non-finite | `INVALID_RENDERABLE_VALUE` | `frameX` / `frameY` |
| Sprite frame size non-finite or <= 0 | `INVALID_RENDERABLE_VALUE` | `frameWidth` / `frameHeight` |
| Unknown/immutable patch field | `INVALID_PATCH_FIELD` | field name |

All rejections are atomic; no snapshot, registry, command cache, or diagnostic count changes except documented failure records. A valid but unavailable sprite source is a draw-time skip, not an error.
