# Rendering API Contract

## Additive public exports

| Export | Kind | Purpose |
|---|---|---|
| `RenderManager` | class | Owns renderables, eligibility, ordering, frame draw planning, diagnostics |
| `RenderManagerState` | frozen enum | `DETACHED`, `ACTIVE`, `SUSPENDED`, `DISPOSED` |
| `RenderSpace` | frozen enum | `WORLD`, `SCREEN` |
| `RenderableType` | frozen enum | `RECTANGLE`, `CIRCLE`, `IMAGE`, `TEXT` |
| `RenderDiagnostics` | class/object | Frozen diagnostics snapshot builder |
| `RenderError` | class | Stable rendering error |
| `RENDER_ERROR_CODES` | frozen enum | Stable error codes |

## Engine integration

| Member | Signature | Behavior |
|---|---|---|
| Attach | `engine.attachRender(manager)` | Once while engine `CREATED`; rejects otherwise |
| Getter | `engine.render` | Attached manager or `null` |

`engine.info` unchanged. Existing `setRenderHook` and scene `onRender` remain supported.

## RenderManager

| Member | Signature/Shape | Behavior |
|---|---|---|
| State | `manager.state` | `RenderManagerState` |
| Register | `manager.register(definition)` | Validates, assigns monotonic id, returns frozen `RenderableSnapshot`; duplicate live name rejects |
| Release | `manager.release(target)` | Explicit release; returns `null`; frees name, retires id, rejects later use |
| Get state | `manager.getState(target)` | Frozen `RenderableSnapshot` |
| Update | `manager.update(target, patch)` | Atomic validated mutation; returns new frozen `RenderableSnapshot` |
| Diagnostics | `manager.diagnostics` | Frozen observational snapshot |
| Lifecycle | `attach/suspend/resume/dispose` | Engine-driven; dispose terminal/idempotent |
| Frame draw | `manager.renderFrame(context)` | Engine-driven; builds eligible plan and executes backend primitives while active |

### Targets and return shapes

- A target is a manager-owned `RenderableSnapshot` handle returned by `register`/`getState`/`update`, a positive integer id, or a trimmed non-empty live name.
- `register`, `getState`, and `update` return frozen snapshots; each snapshot also acts as an opaque handle bound to its owning manager. Earlier snapshots never change.
- `release` returns `null` and makes the target invalid for later operations.
- Snapshot fields and order are defined in [data-model.md](../data-model.md#renderablesnapshot-frozen).

## Renderer backend extension

`Renderer` remains the backend abstraction. This increment adds primitive draw methods:

- `drawRectangle(command)`
- `drawCircle(command)`
- `drawImage(command)`
- `drawText(command)`

Each command is a frozen screen-space object defined in [data-model.md](../data-model.md#rendercommand-internal-frozen). `Canvas2DRenderer` implements these primitives. No alternative `drawCommand` dispatch is part of this increment. Existing `initialize`, `resize`, `beginFrame`, `endFrame`, and `dispose` remain.

## Frame behavior

When attached and engine running, the manager participates in the render phase deterministically. No draw occurs while disposed; suspended behavior follows the engine lifecycle contract. Draw eligibility is live + visible + drawable with no viewport culling.

## Compatibility

- No render manager attached: existing renderer/hook/scene behavior unchanged.
- Existing public renderer methods remain callable.
- Render diagnostics are exposed through `manager.diagnostics` and `engine.render.diagnostics`, never through `engine.info`.
