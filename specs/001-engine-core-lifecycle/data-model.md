# Data Model: Engine Core and Lifecycle

This feature has no persistent storage. The entities below are in-memory runtime
concepts derived from the feature specification.

## Configuration

| Field | Type | Required | Default | Validation / behavior |
|---|---|---|---|---|
| `canvas` | Element or CSS selector string | Yes | None | Must resolve to a valid, non-disposed canvas-like surface; otherwise `INVALID_CONFIG` |
| `width` | Positive finite number | No | `1280` | Logical width; invalid values rejected |
| `height` | Positive finite number | No | `720` | Logical height; invalid values rejected |
| `backgroundColor` | String | No | `"#000000"` | Must be accepted by the selected renderer; otherwise rejected |
| `targetFPS` | Positive finite number | No | `60` | Non-positive or non-finite falls back to 60 with a diagnostic |
| `rendering` | Object | No | `{ backend: "canvas2d" }` | `backend` must be supported; unsupported values rejected |
| `debug` | Boolean | No | `false` | Non-boolean falls back to false with a diagnostic |
| `autoStart` | Boolean | No | `false` | If true, loop starts after successful initialization |
| `backgroundBehavior` | `"suspend"` or `"continue"` | No | `"suspend"` | Other values rejected |

Unknown top-level keys are rejected with `INVALID_CONFIG` to prevent silent typos.

## Engine Instance

| Field | Type | Description |
|---|---|---|
| `config` | Frozen Configuration | Validated, normalized startup configuration |
| `state` | Lifecycle State | Current lifecycle condition |
| `renderer` | Rendering Contract | Selected renderer adapter instance |
| `loop` | Game Loop | Owns frame scheduling and phase execution |
| `time` | Frame Timing Record | Current timing values |
| `diagnostics` | Runtime Diagnostics | Read-only snapshot source |
| `visibility` | Visibility Controller | Browser visibility policy holder |

Relationships: one Engine Instance owns one Renderer, one Game Loop, one Time service,
one Diagnostics snapshot and one Visibility Controller per rendering surface.

## Lifecycle State

Values: `CREATED`, `INITIALIZED`, `RUNNING`, `PAUSED`, `STOPPED`, `DISPOSED`.

Transition rules (see also `contracts/lifecycle.md`):

| From | Allowed to | Notes |
|---|---|---|
| CREATED | INITIALIZED, DISPOSED | Initialization validates config and environment |
| INITIALIZED | RUNNING, DISPOSED | `start()` creates the single loop |
| RUNNING | PAUSED, STOPPED, DISPOSED | Loop can be suspended or terminated |
| PAUSED | RUNNING, STOPPED, DISPOSED | `resume()` resets timing reference |
| STOPPED | DISPOSED | Terminal; restart is rejected |
| DISPOSED | None | All operations rejected |

## Frame Timing Record

| Field | Unit | Description |
|---|---|---|
| `timestamp` | Milliseconds | Monotonic timestamp supplied by the frame scheduler |
| `deltaTime` | Seconds | Clamped difference from previous timestamp, maximum 0.25 s |
| `elapsedRuntime` | Seconds | Sum of clamped deltas while running |
| `frameNumber` | Count | Increments once per executed update/render cycle |
| `fps` | Frames per second | Observed rate derived from recent deltas |

Rules: timing is initialized before the first update; after start or resume the first
delta is 0; update always runs before render; rendering is skipped while paused or stopped.

## Runtime Diagnostics

Read-only snapshot fields: `state`, `frameNumber`, `deltaTime`, `elapsedRuntime`, `fps`,
`targetFPS`, `canvasWidth`, `canvasHeight`. The snapshot is frozen on read and must add
under 1 percent of frame time.

## Rendering Contract

| Field / operation | Description |
|---|---|
| `backend` | Identifier of the active backend; initial value `canvas2d` |
| `initialize(surface, config)` | Validates the surface and prepares the backend |
| `resize(width, height)` | Applies logical dimensions |
| `beginFrame(backgroundColor)` | Starts a frame and clears to the background color |
| `endFrame()` | Finishes a frame |
| `dispose()` | Releases backend resources |

Game logic never calls a Canvas context directly; all drawing-oriented work goes
through this contract.
