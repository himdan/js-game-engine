# Testability Contract: Scene Management

All scene behavior is verifiable with injected timing and injected notifications. Tests do
not require a browser, a rendering surface, wall-clock time or network access.

## `FakeScene`

`FakeScene` extends `Scene` and records notification order without platform access.

| Member | Signature | Behavior |
|---|---|---|
| Constructor | `new FakeScene(name, options = {})` | `options.log` is a shared ordered array across scenes; `options.hooks` supplies extra callbacks keyed by notification name |
| Events | `scene.events` | Frozen copy of `{ sequence, scene, notification, timing }` entries; `sequence` is insertion order, never a timestamp |
| Count | `scene.notificationCount(notification)` | Number of logged calls for one notification kind |
| Inject failure | `scene.failOn(notification, error, options = {})` | Makes that notification throw; `once` defaults to `true` |
| Clear failures | `scene.clearFailures()` | Removes all injected failures |
| Set hook | `scene.setHook(notification, fn)` | Adds a callback run after logging; used for reentrancy attempts |
| Clear log | `scene.clearLog()` | Empties local/shared entries without changing scene state |
| Dispose count | `scene.disposeCalls` | Number of `onDispose` invocations, including a contained failure; at most one per scene |

Each wrapper logs before invoking an injected failure or extra callback, so a failing
notification still appears exactly once in the order log. Timing is forwarded by identity.

## Injected timing

Tests pass the existing `TimeService.record` shape or an equivalent object:

```js
{ frameNumber: 1, deltaTime: 1 / 60, timestamp: 16.67, elapsedRuntime: 16.67, fps: 60 }
```

`frameNumber` must be finite and unique for each frame. It is the identity used to assert
once-per-frame delivery and to suppress render after a failed update. No test may derive
ordering from `timestamp` or call a real clock.

## Required deterministic scenarios

### Registration and activation

- Empty manager: no names, no active scene and three frames produce no notifications.
- Register two scenes while inactive: both names listed and neither active.
- First activation logs `onEnter` for the target only and records `from: null`.
- Switch A → B logs `onExit:A` before `onEnter:B`, leaves A `SUSPENDED` and B active.
- Reactivating the already active scene logs nothing and leaves the latest transition unchanged.
- Registering a scene while another is active does not change the active scene.
- Unknown name, duplicate name, empty name and disposed scene reject without state change.

### Frames and timing

- One frame with A active logs `onUpdate:A` then `onRender:A` with the same timing object.
- Only the active scene receives frame notifications across repeated frames.
- A switch between frames causes the next frame to notify only the incoming scene.
- Repeated `update` with the same `frameNumber` produces no second notification.
- No active scene produces zero notifications across many frames.

### Lifecycle and pause

- Pause → several frames → resume produces no notifications while paused and restores the
  same scene without a new `onEnter`.
- A switch requested while paused rejects `SCENE_PAUSED` and leaves the scene unchanged.
- Stop suspends the active scene; engine disposal disposes every scene exactly once.
- Visibility hide/show follows pause/resume and preserves the same scene.

### Failure containment and rollback

- `onEnter` failure during a switch throws `NOTIFICATION_FAILED`, restores the previous
  scene and records `restored` in `lastTransition`.
- `onExit` failure leaves the outgoing scene active and the incoming scene unchanged.
- Retry after entry failure succeeds once the injected failure is cleared.
- `onUpdate` failure records `lastNotificationFailure`, skips that frame's `onRender`,
  keeps the scene active and allows the next frame to proceed.
- `onRender` failure is recorded and does not affect later frames.
- `onDispose` failure is contained; disposal stays terminal and every scene is attempted once.
- Engine hook failures still produce `EngineError.RUNTIME_FAILURE` and stop the loop,
  confirming scene containment did not change feature 001 behavior.

### Reentrancy and diagnostics

- `onEnter` calling `activate` rejects `REENTRANT_NOTIFICATION` without a nested transition.
- `onUpdate` calling `activate`, `disposeScene`, `suspend` or `dispose` is rejected by the
  same guard.
- Reading diagnostics does not append notifications or alter state.
- A rejected activation is visible as `lastTransition.outcome === 'rejected'` with code,
  phase and field.
- After manager disposal, diagnostics report `DISPOSED`, empty `sceneNames` and no active scene.

### Disposal and scale

- Disposing an inactive scene leaves other scenes activatable and its name as a tombstone.
- Disposing the active scene clears active identity and later frames are silent.
- A fresh manager after disposal starts empty with no active scene.
- 50 scenes and 1,000 switches keep exactly one active scene and preserve exit-before-enter
  order in 100% of samples.
- 50 scenes and 10,000 frames keep mean handoff time below 0.167 ms with bounded records.
- 100 pause/resume cycles restore the same scene every time with zero paused notifications.
- 100 frames and 100 operations after disposal produce no notifications and all mutating
  operations reject.

## Validation environment

Tests run only through the Docker Compose `engine-tests` service:

```sh
docker compose run --rm engine-tests npm test
docker compose run --rm engine-tests node --test tests/integration/scene-soak.test.js
```

Host Node.js is not required.
