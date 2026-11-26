# Engine Integration Contract: Scene Management

## Registration

| Member | Signature | Behavior |
|---|---|---|
| Attach scenes | `engine.attachScenes(manager)` | Registers one `SceneManager` for the engine; allowed only while the engine is `CREATED` and no manager is attached. A second registration is rejected with `INVALID_TRANSITION`. |
| Read scenes | `engine.scenes` | Read-only reference to the attached manager, or `null` when none is attached. |
| Game loop handoff | `loop.setScenes(manager)` | Internal setter that stores a nullable manager. `GameLoop` imports no scene module and remains unchanged when the value is `null`. |

No new top-level configuration key is introduced. The closed configuration contract from
feature 001 remains unchanged. The manager is optional: an engine without one behaves
exactly as in features 001 and 002.

## Lifecycle mapping

| Engine operation | Scene manager operation |
|---|---|
| `initialize()` | `attach()` after renderer and visibility setup and before input attachment; `DETACHED` → `ACTIVE` |
| `start()` | `resume()` when the manager is `SUSPENDED`; no call when already active |
| `pause()` | `suspend()` when the manager is `ACTIVE`; active scene becomes suspended |
| `resume()` | `resume()` when the manager is `SUSPENDED`; same scene becomes active without a new entry notification |
| `stop()` | `suspend()` when the manager is `ACTIVE` |
| `dispose()` | `dispose()` once; every scene is disposed exactly once and the manager becomes terminal |

`attach()` is idempotent when called again with the same manager while the engine is
still `CREATED`, so an engine initialization that fails later can be retried. If engine
initialization fails before `manager.attach()`, the manager remains `DETACHED`; if it fails
afterward, the manager remains attached and `ACTIVE`. In both cases no frame is scheduled,
no scene is entered and no scene notification is issued.

## Frame order

The game loop calls scene notifications around the existing hooks without changing their
relative order:

1. Begin the input cycle.
2. Calculate frame timing into a reused timing record.
3. Execute the game update hook. A switch requested here applies to both notifications in this frame.
4. Deliver the active scene's update notification with the timing record.
5. Begin the renderer frame.
6. Deliver the active scene's render notification.
7. Execute the game render hook.
8. End the renderer frame and schedule the next animation frame.

Consequences that consumers may rely on:

- Scene update precedes scene render, and each occurs at most once per frame.
- The renderer has begun its frame before any scene rendering notification.
- When no manager is attached, or no scene is active, steps 4 and 6 are inert and the
  loop is otherwise identical to feature 001.

## Failure containment

A scene update or render notification failure is handled by the manager, not by the game
loop. The manager records the failure in its diagnostics, skips the remaining scene
notifications for that frame, keeps the active scene unchanged, and returns normally.
The renderer's frame-end and frame scheduling still execute, and later frames continue.
Failures in engine-owned phases (input, timing, hooks or renderer) remain governed by the
feature 001 runtime failure contract.

## Paused and stopped behavior

While the engine is paused or stopped, the manager is suspended: the active scene is
suspended, no frame notification is delivered, and activation requests are rejected with
`SCENE_PAUSED`. Resuming restores the same scene as active without re-running its entry
notification. Switching while paused never queues a deferred change.

## Disposal behavior

Engine disposal disposes the manager and every registered scene exactly once. The manager
reference remains readable but terminal; later manager operations fail with
`MANAGER_DISPOSED`, and later scene operations fail with `SCENE_DISPOSED`. Scene
diagnostics remain on `engine.scenes.diagnostics`; no scene fields are added to the
feature 001 `engine.info` diagnostic shape.
