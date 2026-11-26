# Diagnostics Contract: Scene Management

## Surface

| Member | Signature | Behavior |
|---|---|---|
| Manager diagnostics | `manager.diagnostics` | Read-only frozen snapshot of scene state |
| Engine access | `engine.scenes.diagnostics` | Same snapshot when a manager is attached; `engine.scenes` is `null` otherwise |

No scene fields are added to `engine.info`. The feature 001 diagnostic shape remains
unchanged.

## Snapshot fields

| Field | Type | Description |
|---|---|---|
| `state` | `ManagerState` | Current manager state; `DISPOSED` makes disposal observable |
| `sceneNames` | Frozen `string[]` | All registered names, including disposed tombstones; empty after manager disposal |
| `activeScene` | String \| `null` | Active scene name only while the manager is `ACTIVE`; `null` while detached, suspended, disposed or when no scene is current |
| `lastTransition` | Frozen transition record \| `null` | Latest attempted switch |
| `lastNotificationFailure` | Frozen failure record \| `null` | Latest contained notification failure |

The whole snapshot, its arrays and its nested records are frozen. A getter may return a
cached object until the next observable change; consumers must not rely on object identity
across changes.

## Transition record fields

| Field | Type | Description |
|---|---|---|
| `sequence` | Monotonic count | Increases once per attempted switch |
| `from` | String \| `null` | Outgoing scene name or `null` |
| `to` | String | Requested scene name |
| `order` | Frozen array of `{ notification, scene }` | Notifications actually called, in call order |
| `outcome` | `success` \| `rejected` | Result of the attempt |
| `code` | String \| `null` | Error code on rejection; `null` on success |
| `phase` | String \| `null` | Failing phase on rejection; `null` on success |
| `field` | String \| `null` | Offending scene name or state token; `null` when not applicable |
| `restored` | String \| `null` | Active scene restored after rollback; `null` otherwise |

A no-op activation of the already active scene does not create a record. A rejected switch
replaces `lastTransition` with an `outcome: 'rejected'` record and leaves scene state
unchanged.

## Failure record fields

| Field | Type | Description |
|---|---|---|
| `code` | String | `NOTIFICATION_FAILED` |
| `message` | Human-readable string | Message from the original failure |
| `phase` | String | `update`, `render` or `dispose` |
| `field` | String | Scene name that failed |
| `notification` | String | `onUpdate`, `onRender` or `onDispose` |
| `frameNumber` | Finite number \| `null` | Frame key for frame failures; `null` for disposal |

Only the latest failure is retained. Entry and exit failures are reported through the
transition record and do not replace `lastNotificationFailure`; they are thrown to the
caller rather than contained.

## Observational guarantees

Reading diagnostics MUST NOT:

- change manager or scene state;
- call any scene notification;
- register, activate, suspend, resume or dispose a scene;
- append to the notification log used by tests;
- advance a frame or read a clock;
- grow an event history.

Diagnostics remain readable after manager disposal. In that state they report `state:
'DISPOSED'`, an empty `sceneNames` array, `activeScene: null`, and any retained latest
transition or failure records.
