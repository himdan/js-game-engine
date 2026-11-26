# Data Model: Scene Management

This feature has no persistent storage. All entities below are in-memory runtime concepts
derived from the feature specification, its clarifications and the decisions in
[`research.md`](./research.md).

## Scene

| Field | Type | Required | Default | Validation / behavior |
|---|---|---|---|---|
| `name` | Non-empty string | Yes | None | Trimmed on construction; rejects empty, whitespace-only or non-string names with `INVALID_SCENE_NAME`; immutable |
| `state` | `REGISTERED` \| `ACTIVE` \| `SUSPENDED` \| `DISPOSED` | Derived | `REGISTERED` | Changed only by the owning `SceneManager`; exposed read-only |
| `notifications` | Frozen map of callbacks | Yes | Empty map | May contain `onEnter`, `onExit`, `onUpdate`, `onRender` and `onDispose`; each must be a function when supplied |
| `owner` | `SceneManager` \| `null` | Derived | `null` | Set on registration and cleared on manager disposal; internal |
| `disposeCalls` | Count | Derived | `0` | Increments once when `onDispose` is invoked, even if it throws; internal |

A scene is an opaque container. It owns no entities, components, transforms, assets or
rendering backend. Notification callbacks receive the engine-supplied timing record and
are the only way game behavior is attached to a scene.

### Scene state transitions

| From | Allowed to | Trigger | Notes |
|---|---|---|---|
| `REGISTERED` | `ACTIVE` | Successful `onEnter` during activation | Scene becomes the current scene |
| `REGISTERED` | `DISPOSED` | Scene or manager disposal | Terminal |
| `ACTIVE` | `SUSPENDED` | Successful `onExit`, manager suspend or engine pause/stop | Opaque state is preserved |
| `ACTIVE` | `DISPOSED` | Scene or manager disposal | Clears active identity if it was current |
| `SUSPENDED` | `ACTIVE` | Activation or manager resume | No new registration; no `onEnter` on resume |
| `SUSPENDED` | `DISPOSED` | Scene or manager disposal | Terminal |
| `DISPOSED` | None | — | All later operations reject `SCENE_DISPOSED` |

Failed entry and exit notifications leave the prior state unchanged. Failed update, render
or dispose notifications never change scene state. A scene that stops being active becomes
`suspended` and can be reactivated later with its state preserved.

## SceneManager

| Field | Type | Description |
|---|---|---|
| `state` | `DETACHED` \| `ACTIVE` \| `SUSPENDED` \| `DISPOSED` | Manager lifecycle state; exposed read-only |
| `_registry` | Ordered `Map<name, Scene>` | All registered scenes, including disposed tombstones until manager disposal |
| `_activeScene` | `Scene` \| `null` | Internal active identity; retained while the manager is suspended |
| `_notifying` | Boolean | Reentrancy guard around every scene notification |
| `_frameNumber` | Finite number \| `null` | Last processed timing frame; prevents duplicate handoff in one frame |
| `_skipRenderFrame` | Finite number \| `null` | Frame whose render notification is skipped after an update failure |
| `_lastTiming` | Timing record \| `null` | Last timing supplied to `update` or `activate`; reused for entry notifications |
| `_lastTransition` | Transition record \| `null` | Most recent activation attempt; no-op activations are not recorded |
| `_lastFailure` | Failure record \| `null` | Most recent contained notification failure |
| `_diagnosticsCache` | Frozen snapshot \| `null` | Cached observational snapshot, invalidated on observable change |

The manager is the registry and lifecycle owner. It enforces one active scene, performs
switches, maps engine lifecycle operations to scenes and delivers at most one update and
one render notification per frame. No listener list or transition history grows with frame
count.

### Manager state transitions

| From | Allowed to | Trigger | Notes |
|---|---|---|---|
| `DETACHED` | `ACTIVE` | `attach()` | Engine initialization; no scene notification |
| `ACTIVE` | `SUSPENDED` | `suspend()` | Engine pause or stop; active scene becomes suspended |
| `SUSPENDED` | `ACTIVE` | `resume()` | Engine start or resume; retained scene becomes active without `onEnter` |
| `DETACHED` \| `ACTIVE` \| `SUSPENDED` | `DISPOSED` | `dispose()` | Terminal; disposes every scene exactly once |
| `DISPOSED` | None | — | All later operations reject `MANAGER_DISPOSED` |

`attach()` is idempotent when called with the same manager while the engine is still
`CREATED`, allowing a failed initialization to be retried. All other invalid transitions
reject with `INVALID_TRANSITION` and leave state unchanged.

## Transition record

| Field | Type | Description |
|---|---|---|
| `sequence` | Monotonic count | Increments once per attempted switch; no-op activations do not increment |
| `from` | String \| `null` | Outgoing scene name, or `null` for a first activation |
| `to` | String | Requested incoming scene name |
| `order` | Frozen array of `{ notification, scene }` | Notifications actually called, in call order; for example `exit:A` then `enter:B` |
| `outcome` | `success` \| `rejected` | Result of the attempt |
| `code` | String \| `null` | Scene error code when rejected; `null` on success |
| `phase` | String \| `null` | Operation phase that failed; `null` on success |
| `field` | String \| `null` | Offending scene name or field; `null` when not applicable |
| `restored` | String \| `null` | Active scene name restored after rollback; `null` otherwise |

Only the latest transition is retained. A rejected switch records the same error code,
phase and field that was reported to the caller. A no-op activation of the already active
scene leaves this record unchanged.

## Failure record

| Field | Type | Description |
|---|---|---|
| `code` | String | Always `NOTIFICATION_FAILED` in this increment |
| `message` | Human-readable string | Explanation from the original failure |
| `phase` | String | Operation that contained the failure: `update`, `render` or `dispose` |
| `field` | String | Scene name that failed |
| `notification` | `onUpdate` \| `onRender` \| `onDispose` | Hook that threw |
| `frameNumber` | Finite number \| `null` | Frame key when the failure occurred during a frame; `null` for disposal |

Failure records are contained: they never escape `update`, `render` or disposal, and only
the latest failure is retained. A frame failure in `onUpdate` suppresses that frame's
`onRender`; a failure in `onRender` affects no later frame.

## Diagnostics snapshot

| Field | Type | Description |
|---|---|---|
| `state` | Manager state | `DISPOSED` makes disposal observable |
| `sceneNames` | Frozen `string[]` | All registered names, including tombstones; empty after manager disposal |
| `activeScene` | String \| `null` | Active scene name only when the manager is `ACTIVE`; `null` otherwise |
| `lastTransition` | Frozen transition record \| `null` | Latest attempted switch |
| `lastNotificationFailure` | Frozen failure record \| `null` | Latest contained failure |

The snapshot is frozen and observational. Reading diagnostics never changes state, issues
a notification, appends a log or advances a frame. Scene diagnostics live at
`engine.scenes.diagnostics`; no fields are added to `engine.info`.

## Timing record

| Field | Type | Source |
|---|---|---|
| `frameNumber` | Finite number | Existing `TimeService.record.frameNumber` |
| `deltaTime` | Finite number ≥ 0 | Existing `TimeService.record.deltaTime` |
| `timestamp` | Finite number | Existing `TimeService.record.timestamp` |
| `elapsedRuntime` | Finite number ≥ 0 | Existing `TimeService.record.elapsedRuntime` |
| `fps` | Finite number ≥ 0 | Existing `TimeService.record.fps` |

The manager forwards this record by identity and treats it as read-only. Tests inject an
equivalent object; a missing or non-finite `frameNumber` is rejected with `INVALID_TIMING`
rather than using wall-clock time.

## Notification record

| Field | Type | Description |
|---|---|---|
| `notification` | `onEnter` \| `onExit` \| `onUpdate` \| `onRender` \| `onDispose` | Hook called |
| `scene` | String | Scene name that received the hook |
| `timing` | Timing record \| `null` | Timing passed to the hook; `null` for disposal or entry/exit before the first frame |

Order is determined by an injected monotonically increasing `sequence` in test fakes, never
by timestamps. The manager itself does not retain these records beyond the latest
transition order.

## Relationships

- One `Scene` belongs to at most one `SceneManager` after registration.
- One `SceneManager` owns one ordered registry, one internal active identity and at most one
  cached diagnostics snapshot.
- The engine owns at most one `SceneManager`, attached through `attachScenes()`.
- A transition references exactly one outgoing scene or `null` and one incoming scene.
- A frame handoff references at most one active scene and one borrowed timing record.
- A manager disposal disposes every registered scene exactly once and clears the registry.
