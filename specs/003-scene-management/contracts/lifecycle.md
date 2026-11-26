# Lifecycle Contract: Scene Management

This contract defines manager, scene and engine lifecycle behavior. It complements the
member signatures in [`scene-api.md`](./scene-api.md) and the engine hooks in
[`engine-integration.md`](./engine-integration.md).

## Manager states

| State | Meaning | Allowed operations |
|---|---|---|
| `DETACHED` | Constructed but not connected to an engine | `register`, `activate`, `attach`, `dispose`, diagnostics |
| `ACTIVE` | Connected and permitted to deliver frame notifications | All operations except `attach` and `resume` from `ACTIVE` |
| `SUSPENDED` | Engine paused or stopped; active identity retained but not exposed | Diagnostics, `resume`, `dispose`; activation rejects `SCENE_PAUSED` |
| `DISPOSED` | Terminal | Diagnostics only; all mutating operations reject `MANAGER_DISPOSED` |

| From | To | Operation | Side effects |
|---|---|---|---|
| `DETACHED` | `ACTIVE` | `attach()` | No scene notification |
| `ACTIVE` | `SUSPENDED` | `suspend()` | Active scene becomes `SUSPENDED` |
| `SUSPENDED` | `ACTIVE` | `resume()` | Retained scene becomes `ACTIVE`; no `onEnter` |
| Any non-disposed | `DISPOSED` | `dispose()` | Every scene disposed exactly once; registry cleared |

`attach()` called again with the same manager while it is already `ACTIVE` or `SUSPENDED`
is a no-op. Any other invalid transition rejects `INVALID_TRANSITION` without changing
state.

## Scene states

| State | Meaning |
|---|---|
| `REGISTERED` | Registered, never activated or rolled back to a pre-active state |
| `ACTIVE` | Current scene of an active manager |
| `SUSPENDED` | Previously active; opaque state preserved and reactivatable |
| `DISPOSED` | Terminal; cannot be registered again or activated |

A switch leaves exactly one scene `ACTIVE` at every observable point. The outgoing scene is
`suspended` on successful exit; engine pause or stop also suspends it. Resume restores the
same scene without re-running `onEnter`.

## Switch procedure

For `activate(name)` when `name` is not already active:

1. Assert the manager is not disposed, not suspending and not already inside a
   notification.
2. Assert the manager allows activation; while `SUSPENDED` reject `SCENE_PAUSED`.
3. Resolve the named scene from the registry. Unknown names reject `UNKNOWN_SCENE`;
   disposed tombstones reject `SCENE_DISPOSED`.
4. Begin a transition record with `from` set to the current scene name or `null`, `to` set
   to the requested name, and an empty `order` array.
5. If an outgoing scene exists, set the reentrancy guard, call `onExit(timing, scene)`,
   append the call to `order`, and clear the guard. If `onExit` throws, leave the outgoing
   scene `ACTIVE`, record the rejection with phase `exit`, rethrow `NOTIFICATION_FAILED`
   and do not change the active identity.
6. Suspend the outgoing scene and clear the active identity.
7. Restore the incoming scene's prior state to `ACTIVE`, set it as active and record it.
8. Set the reentrancy guard, call `onEnter(timing, scene)`, append the call to `order`, and
   clear the guard. If `onEnter` throws, restore the outgoing scene to `ACTIVE` when one
   existed, otherwise restore the incoming scene's prior state and clear active identity;
   record the rejection with `restored`, rethrow `NOTIFICATION_FAILED`.
9. On success, mark the record `success`, replace `lastTransition` and return.

Implementation detail is allowed only insofar as it preserves these observable rules. No
compensating `onEnter` is issued during rollback; notification hooks are responsible for
their own external side effects.

## Reentrancy

The reentrancy guard is active around every call to `onEnter`, `onExit`, `onUpdate`,
`onRender` and `onDispose`. Any manager or scene mutating operation called from within one
of those callbacks rejects `REENTRANT_NOTIFICATION`. The nested call does not mutate state
or append a transition record; the outer operation continues unless its own hook throws.

Ordinary update hooks run before scene notifications and may call `activate(name)`; that is
not a nested notification and applies to the same frame. A scene that needs deferred
self-switching should expose an intent that the host applies between frames; no such queue
is part of this increment.

## Pause, stop and resume

| Engine operation | Manager operation | Scene result |
|---|---|---|
| `initialize()` | `attach()` | No scene state change |
| `start()` from `INITIALIZED` or `PAUSED` | `resume()` when suspended | Retained scene becomes `ACTIVE` without `onEnter` |
| `pause()` | `suspend()` | Active scene becomes `SUSPENDED`; no notification |
| `resume()` | `resume()` when suspended | Same scene active again; no notification |
| `stop()` | `suspend()` | Active scene becomes `SUSPENDED`; no notification |
| `dispose()` | `dispose()` | All scenes disposed exactly once |

Activation while the manager is `SUSPENDED` rejects `SCENE_PAUSED`; no deferred switch is
stored. Frames while paused produce no scene notifications because the engine loop is
stopped, and any direct manager frame call while suspended rejects `SCENE_PAUSED`.

## Frame lifecycle

For each engine frame, the game loop performs the manager handoff:

1. `input.beginCycle()` and timing run unchanged.
2. The game update hook runs; any allowed switch is applied here.
3. `manager.update(record)` runs. If a scene is active, it calls `onUpdate(record, scene)`
   once. The frame key is `record.frameNumber`.
4. `renderer.beginFrame()` runs.
5. `manager.render()` runs. If a scene is active and update did not fail for this frame, it
   calls `onRender(record, scene)` once.
6. The game render hook and `renderer.endFrame()` run unchanged.

Frame rules:

- Repeated `update` calls with the same `frameNumber` are no-ops.
- A failing `onUpdate` records `NOTIFICATION_FAILED`, suppresses that frame's `onRender`,
  keeps the scene active and returns normally.
- A failing `onRender` records `NOTIFICATION_FAILED` and returns normally.
- Engine-owned failures in input, timing, user hooks or renderer still follow the feature
  001 runtime failure contract and may stop the loop.

## Disposal

`scene.dispose()` and `manager.dispose()` are terminal and idempotent in effect: each
scene's `onDispose` is invoked at most once even when both paths are used. Disposing an
inactive scene leaves other scenes usable and preserves its name as a tombstone. Disposing
the active scene clears active identity immediately, and later frames deliver no scene
notification.

Manager disposal disposes every registered scene, clears active identity and registry,
and sets state `DISPOSED`. Later mutating operations reject `MANAGER_DISPOSED`; diagnostics
remain readable and report disposal. Engine disposal stops the loop before disposing the
manager so no post-disposal frame call occurs. Disposing a manager directly while its engine
is still running is not the supported shutdown path: the next frame handoff rejects and the
existing GameLoop failure handling stops the loop. A fresh manager created afterward has an
empty registry and no active scene.
