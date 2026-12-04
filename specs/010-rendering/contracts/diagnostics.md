# Render Diagnostics Contract

## Surface

- `renderManager.diagnostics`
- `engine.render.diagnostics` when attached
- Never exposed through `engine.info`

## Shape

Frozen snapshot:

| Field | Type | Notes |
|---|---|---|
| `state` | `RenderManagerState` | Manager state |
| `renderableCount` | integer >= 0 | Live renderables |
| `renderableIds` | frozen integer[] | Ascending IDs |
| `drawnLastFrame` | integer >= 0 | Draw commands executed last frame |
| `skippedLastFrame` | integer >= 0 | Eligible visible renderables skipped because a valid `IMAGE` source was unresolved or unavailable |
| `lastOperation` | frozen object or null | `{ sequence, operation, targetId, outcome, code, phase, field }` |
| `lastFailure` | frozen object or null | Last rejection/failure using the same record shape |

`drawnLastFrame` and `skippedLastFrame` are recomputed for each completed render pass. Invisible renderables are excluded from both counts. A frame with no renderables produces zero for both counts.

## Rules

- Observational reads: do not mutate render state, operation history, or frame counters.
- Frozen deeply for manager-owned data.
- Cached until an observable change.
- Readable after disposal.
- Successful observational reads do not advance `sequence` or alter `lastOperation`.
