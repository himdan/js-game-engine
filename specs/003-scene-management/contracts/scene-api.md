# Scene API Contract

The scene API is the public surface game code uses to define scenes, register them and
drive transitions. It contains no game-specific scenes, entities, components or rendering
backend references.

## Exported surface

| Export | Kind | Purpose |
|---|---|---|
| `Scene` | Class | Named opaque scene with injected lifecycle notifications |
| `SceneManager` | Class | Registry, active-scene owner and frame handoff |
| `SceneState` | Frozen enum | `REGISTERED`, `ACTIVE`, `SUSPENDED`, `DISPOSED` |
| `ManagerState` | Frozen enum | `DETACHED`, `ACTIVE`, `SUSPENDED`, `DISPOSED` |
| `SceneDiagnostics` | Class | Read-only snapshot builder; normally accessed through `manager.diagnostics` |
| `SceneError` | Error class | Scene-specific failure carrying the `EngineError` shape |
| `SCENE_ERROR_CODES` | Frozen enum | Stable error codes for programmatic handling |

All getters are read-only. Arrays and snapshots exposed by the API are frozen.

## `Scene`

| Member | Signature | Behavior |
|---|---|---|
| Constructor | `new Scene(name, notifications = {})` | Trims and validates the name; stores callback references; starts in `REGISTERED`. Missing callbacks are treated as no-ops. |
| Name | `scene.name` | Immutable trimmed scene name |
| State | `scene.state` | Current `SceneState`, changed only by the owning manager |
| Dispose | `scene.dispose()` | Terminal; invokes `onDispose` at most once, notifies the owning manager and returns `this`. Rejects `SCENE_DISPOSED` when already disposed and `REENTRANT_NOTIFICATION` when called during a notification. |

### Notification callbacks

| Callback | Invoked by | Timing argument |
|---|---|---|
| `onEnter(timing, scene)` | Successful activation | Last supplied timing, or `null` before any frame |
| `onExit(timing, scene)` | Switch away from an active scene | Last supplied timing, or `null` before any frame |
| `onUpdate(timing, scene)` | Manager frame update | Current engine timing record, by identity |
| `onRender(timing, scene)` | Manager frame render | Same timing record as the update for that frame |
| `onDispose(timing, scene)` | Scene or manager disposal | `null` |

The `scene` argument is the scene instance itself; it is supplied so one callback can serve
several scenes. A callback throwing during `activate` causes `NOTIFICATION_FAILED` after
rollback. A callback throwing during a frame or disposal is contained and recorded in
diagnostics.

## `SceneManager`

| Member | Signature | Behavior |
|---|---|---|
| Constructor | `new SceneManager(options = {})` | Starts `DETACHED` with an empty registry and no active scene. `options` is reserved for future use; no platform access is performed. |
| Register | `manager.register(scene)` | Adds a scene under its immutable name; returns `this`. Never changes the active scene. Rejects duplicate names, disposed scenes and operations after manager disposal. |
| Scene names | `manager.sceneNames` | Frozen array of registered names, including disposed tombstones until manager disposal |
| Activate | `manager.activate(name, timing = null)` | Switches to a registered scene; returns `this`. No-op for the already active scene. Uses `timing` when supplied, otherwise the last supplied timing. |
| Active scene | `manager.activeScene` | Active scene name only while the manager is `ACTIVE`; otherwise `null` |
| State | `manager.state` | Current `ManagerState` |
| Attach | `manager.attach()` | `DETACHED` → `ACTIVE`; idempotent for the same manager while the engine is `CREATED`; no scene notification |
| Suspend | `manager.suspend()` | `ACTIVE` → `SUSPENDED`; suspends the active scene; no notification |
| Resume | `manager.resume()` | `SUSPENDED` → `ACTIVE`; restores the retained scene without `onEnter` |
| Frame update | `manager.update(timing)` | Engine-facing handoff; at most one `onUpdate` for the active scene; returns `void` |
| Frame render | `manager.render()` | Engine-facing handoff after `renderer.beginFrame()`; at most one `onRender` for the active scene unless update failed for this frame; returns `void` |
| Dispose scene | `manager.disposeScene(name)` | Disposes one scene exactly once; clears active identity if it was current; returns `this` |
| Dispose | `manager.dispose()` | Terminal; disposes every registered scene exactly once, clears active identity and registry; returns `this` |
| Diagnostics | `manager.diagnostics` | Frozen `DiagnosticsSnapshot`; observational only |

## Activation rules

`activate(name)` is the only switch operation. It follows these rules in order:

1. Reject `MANAGER_DISPOSED`, `REENTRANT_NOTIFICATION`, `SCENE_PAUSED` or
   `INVALID_TRANSITION` when the manager state or notification guard forbids the call.
2. Return immediately without a transition record when `name` is already active.
3. Resolve the target; reject `UNKNOWN_SCENE` or `SCENE_DISPOSED` without changing state.
4. Call `onExit` on the outgoing scene before `onEnter` on the incoming scene.
5. Leave the outgoing scene `SUSPENDED` and the incoming scene `ACTIVE` after success.
6. Roll back to the outgoing scene when entry fails, and report the failure to the caller.

A scene may be registered while another scene is active; registration never activates it.
A scene disposed directly while active leaves no active scene and produces no later frame
notification.

## Frame handoff rules

- `update(timing)` requires a finite `timing.frameNumber`; invalid timing rejects with
  `INVALID_TIMING`.
- A repeated call with the same `frameNumber` is a no-op, so no scene receives two update
  notifications for one frame.
- `render()` delivers to the same active scene that received `update()` for that frame.
- When no scene is active, both handoffs are no-ops and the engine loop continues.
- Failures are contained by the manager as defined in
  [`errors.md`](./errors.md) and observable through
  [`diagnostics.md`](./diagnostics.md).

## Ownership and isolation

- The engine owns at most one manager, attached by `engine.attachScenes(manager)`.
- A manager owns at most one active scene identity.
- Scene disposal does not dispose other scenes.
- Manager disposal is terminal; a newly created manager starts empty with no active scene.
- No API member exposes an event queue, listener list, registry map or mutable snapshot.
