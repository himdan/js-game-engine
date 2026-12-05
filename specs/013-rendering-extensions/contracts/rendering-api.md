# Rendering API Extension Contract

## Additive public exports

| Export | Change |
|---|---|
| `RenderableType` | Adds `SPRITE` |
| `Renderable` / snapshot helpers | Expose extended fields |
| `RenderValidation` | Extended validators exported if documented for direct use |

All existing exports remain unchanged. No runtime dependencies are added.

## Draw commands

`drawRectangle`, `drawCircle`, `drawImage`, `drawText`, and new `drawSprite` commands are frozen and include `opacity`, `scaleX`, `scaleY`, and `rotation`. `drawSprite` additionally includes `source`, `frameX`, `frameY`, `frameWidth`, `frameHeight`.

`Canvas2DRenderer` applies alpha/transform state per command and restores state deterministically. Existing backend methods (`initialize`, `resize`, `beginFrame`, `endFrame`, `dispose`) remain unchanged.

## Compatibility

- 010 definitions without extended fields keep their previous observable behavior via defaults.
- `engine.info` is unchanged; diagnostics structure is unchanged.
- The 006 camera projection remains the WORLD base transform.
