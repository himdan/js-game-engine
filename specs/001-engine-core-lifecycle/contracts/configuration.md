# Configuration Contract

## Fields and defaults

| Field | Type | Default | Required | Validation |
|---|---|---|---|---|
| `canvas` | Element or selector string | None | Yes | Must resolve to a valid canvas-like surface |
| `width` | Positive finite number | `1280` | No | Reject non-positive or non-finite values |
| `height` | Positive finite number | `720` | No | Reject non-positive or non-finite values |
| `backgroundColor` | String | `"#000000"` | No | Must be accepted by the selected renderer |
| `targetFPS` | Positive finite number | `60` | No | Fallback to 60 with diagnostic when invalid |
| `rendering` | Object | `{ backend: "canvas2d" }` | No | `backend` must be supported |
| `debug` | Boolean | `false` | No | Fallback to false with diagnostic when invalid |
| `autoStart` | Boolean | `false` | No | Reject non-boolean values |
| `backgroundBehavior` | `"suspend"` or `"continue"` | `"suspend"` | No | Reject other values |

## Validation rules

- The normalized configuration is frozen and exposed only through the Engine instance.
- Unknown top-level keys are rejected with `INVALID_CONFIG`.
- `canvas` is required because there is no safe default surface.
- Fallback cases emit a diagnostic containing the field name, supplied value and
  applied fallback.
- Rejection cases throw or reject with `EngineError` code `INVALID_CONFIG` and name
  the offending field.
- Configuration is fully resolved before any renderer or loop resource is created.

## Diagnostics emitted from fallbacks

Fallback diagnostics are informational, do not throw, and are observable through the
debug channel described in `engine-api.md`.
