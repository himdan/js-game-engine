# Error Contract: Scene Management

## Error shape

All failures throw `SceneError`, which extends the established `EngineError` shape:

| Field | Type | Description |
|---|---|---|
| `code` | String | Stable machine-readable code from `SCENE_ERROR_CODES` |
| `message` | String | Human-readable explanation; wording is not contractual |
| `phase` | String | Operation that failed, such as `register`, `activate`, `update` or `lifecycle` |
| `field` | String (optional) | Offending scene name, timing field or state token |
| `details` | Object (optional) | Additional structured context; always includes a message for notification failures |

Consumers MUST branch on `code`, never on message text. `SCENE_ERROR_CODES` is frozen and
exported from the public surface.

## Codes

| Code | Meaning |
|---|---|
| `INVALID_SCENE_NAME` | Scene name is missing, non-string, empty or whitespace-only |
| `DUPLICATE_SCENE_NAME` | A scene is registered under a name already in the registry |
| `UNKNOWN_SCENE` | Activation or disposal names a scene that is not registered |
| `SCENE_DISPOSED` | Operation targets a disposed scene or tombstone |
| `MANAGER_DISPOSED` | Manager operation attempted after manager disposal |
| `SCENE_PAUSED` | Activation attempted while the manager is suspended |
| `INVALID_TRANSITION` | Lifecycle operation is not allowed in the current manager state |
| `REENTRANT_NOTIFICATION` | Mutating manager operation attempted from inside a scene notification |
| `NOTIFICATION_FAILED` | A scene notification callback threw |
| `INVALID_TIMING` | Frame timing is missing or has a non-finite `frameNumber` |

## Code, phase and field rules

| Operation / condition | Code | `phase` | `field` | `details` |
|---|---|---|---|---|
| `new Scene(name)` with invalid name | `INVALID_SCENE_NAME` | `construct` | Supplied name, or `'name'` for a non-string | None |
| `register(scene)` with duplicate name | `DUPLICATE_SCENE_NAME` | `register` | Duplicate scene name | None |
| `register(scene)` with disposed scene | `SCENE_DISPOSED` | `register` | Scene name | None |
| `activate(name)` with unknown name | `UNKNOWN_SCENE` | `activate` | Requested scene name | None |
| `activate(name)` with disposed tombstone | `SCENE_DISPOSED` | `activate` | Scene name | None |
| `activate(name)` while manager suspended | `SCENE_PAUSED` | `activate` | Requested scene name | None |
| `activate(name)` from a notification | `REENTRANT_NOTIFICATION` | `activate` | Notifying scene name | `notification` |
| `attach`, `suspend`, `resume` from wrong state | `INVALID_TRANSITION` | `lifecycle` | `'state'` | `from`, `to` |
| Any manager operation after disposal | `MANAGER_DISPOSED` | Calling operation | Operation token, such as `'update'` | None |
| Any scene operation after disposal | `SCENE_DISPOSED` | Calling operation | Scene name | None |
| `update(timing)` with invalid timing | `INVALID_TIMING` | `update` | `'frameNumber'` | None |
| `onExit` or `onEnter` throws during activation | `NOTIFICATION_FAILED` | `exit` or `enter` | Scene name | `notification`, `message` |
| `onUpdate`, `onRender` or `onDispose` throws | Contained in diagnostics | `update`, `render` or `dispose` | Scene name | `notification`, `message` |

## Behavior rules

- Invalid registration, activation, disposal and lifecycle operations reject without
  changing scene state or active identity. The only observable change is the latest
  transition record when the rejected operation was an activation.
- `SCENE_PAUSED` has priority over `UNKNOWN_SCENE` for a switch attempted while paused, so
  pause behavior remains deterministic.
- `REENTRANT_NOTIFICATION` has priority over all other activation checks, including
  `SCENE_PAUSED`, so a nested call never mutates state.
- Entry failure rolls back to the previously active scene and then throws
  `NOTIFICATION_FAILED` to the caller. Exit failure leaves the outgoing scene active and
  throws the same code.
- Frame notification failures are contained: `update()` and `render()` return normally,
  the loop continues, and the failure is recorded in diagnostics. A failed `update`
  suppresses only that frame's `render`.
- Disposal failures are contained and recorded. Disposal remains terminal and every scene
  is attempted exactly once.
- Rejected operations never use `EngineError.RUNTIME_FAILURE`; that code remains reserved
  for engine-owned failures under the feature 001 contract.
