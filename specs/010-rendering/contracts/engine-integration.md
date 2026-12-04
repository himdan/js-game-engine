# Render Engine Integration Contract

## Attachment

- `engine.attachRender(manager)` is allowed once while engine is `CREATED`.
- Attaching after initialize/start or attaching a second manager rejects with a stable engine error.
- `engine.render` returns the attached manager or `null`.
- `engine.info` is unchanged.

## Lifecycle mapping

| Engine lifecycle | Render manager |
|---|---|
| initialize | `attach()` / activate as documented |
| start/resume | `resume()` or active |
| pause/stop/hidden visibility | `suspend()` |
| dispose | `dispose()` once before renderer backend disposal |

Manager disposal releases renderable records and caches. Diagnostics remain readable after disposal.

## Frame order

Within the render phase:

1. `renderer.beginFrame(background)`
2. `scenes.render()`
3. render manager draws eligible renderables (if attached/active)
4. engine render hook
5. `renderer.endFrame()`

The manager draw step builds the eligible list (live, visible, drawable, no viewport culling), sorts by `layer`, `zIndex`, stable registration order, resolves camera for `WORLD` items, builds frozen draw commands, and executes backend primitives.

## Resize validation

- Engine and backend resize paths require finite positive width/height.
- Non-finite, zero, or negative values reject with `INVALID_RESIZE_VALUE`, `phase: "resize"`, and `field: "width"` or `"height"`.
- Existing dimensions remain unchanged on rejection.

## Compatibility

- Existing behavior unchanged when no render manager is attached.
- Existing `setRenderHook` and scene `onRender` behavior remain supported.
- Render diagnostics are exposed through `engine.render.diagnostics`, never through `engine.info`.
