# Renderer Contract

## Interface

| Operation | Signature | Responsibility |
|---|---|---|
| Initialize | `initialize(surface, config)` | Validate the surface and prepare the backend; may be async only inside the adapter |
| Resize | `resize(width, height)` | Apply logical dimensions |
| Begin frame | `beginFrame(backgroundColor)` | Start a frame and clear to the background color |
| End frame | `endFrame()` | Finish a frame |
| Dispose | `dispose()` | Release backend resources |

## Initial adapter: Canvas 2D

- Backend identifier: `canvas2d`.
- `initialize` obtains a 2D context from the supplied surface; failure produces
  `INITIALIZATION_FAILED`.
- `resize` applies logical width and height to the surface.
- `beginFrame` clears the surface using the configured background color.
- `endFrame` performs no queuing or deferred work beyond the backend's normal flush.
- `dispose` drops references to the context and surface.

## Boundaries

- The Engine calls only these operations and never accesses a Canvas context directly.
- Game logic is not passed to the renderer.
- A future WebGL or WebGPU adapter implements the same interface without changing
  the Engine or game logic.
- Tests may substitute a fake renderer that records calls.
