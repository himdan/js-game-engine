# Render Error Contract

## Error shape

`RenderError` extends `Error` and exposes frozen/stable fields:

| Field | Type | Description |
|---|---|---|
| `name` | string | `RenderError` |
| `code` | `RENDER_ERROR_CODES` value | Stable machine-readable code |
| `message` | string | Diagnostic message |
| `details` | frozen object | Context; no internal mutable references |
| `phase` | string | Operation/phase (`register`, `update`, `release`, `render`, `resize`, `attach`, etc.) |
| `field` | string or null | Invalid/input field when applicable |

## Codes

| Code | Meaning |
|---|---|
| `INVALID_RENDERABLE` | Definition or patch shape invalid |
| `INVALID_RENDERABLE_VALUE` | Field value invalid, including invalid `source` shape |
| `INVALID_PATCH_FIELD` | Patch field is unknown or immutable |
| `INVALID_TARGET` | Target is neither a positive integer id nor a live name |
| `UNKNOWN_RENDERABLE` | Target id/name has no live renderable |
| `RENDERABLE_RELEASED` | Target was explicitly released |
| `RENDERABLE_DESTROYED` | Target was destroyed by manager disposal |
| `FOREIGN_RENDERABLE` | Target belongs to another manager |
| `DUPLICATE_RENDERABLE_NAME` | Live renderable already uses the requested name |
| `INVALID_STATE` | Operation invalid for manager/engine lifecycle state |
| `MANAGER_DISPOSED` | Manager disposed |
| `INVALID_RESIZE_VALUE` | Resize width/height is non-finite, zero, or negative |
| `BACKEND_FAILURE` | Backend draw/initialize/resize/end failure |

## Atomicity

Rejected operations commit no state changes and no registry mutation. Diagnostics may record `lastOperation` and `lastFailure` rejection as documented, consistent with existing subsystem patterns. Draw-time image unavailability is not an error; it is a skip counted in `skippedLastFrame`.
