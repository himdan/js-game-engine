# Engine Integration Contract

## Registration

| Member | Signature | Behavior |
|---|---|---|
| Attach input | `engine.attachInput(controller)` | Registers one `InputController` for the engine; allowed only while the engine is `CREATED`. A second registration is rejected with `INVALID_TRANSITION`. |
| Read input | `engine.input` | Read-only reference to the attached controller, or `null` when none is attached. |

No new top-level configuration key is introduced. The closed configuration contract from
feature 001 remains unchanged.

## Lifecycle mapping

| Engine operation | Input operation |
|---|---|
| `initialize()` | `attach()` after engine capability and renderer setup succeed |
| `start()` | `resume()` when input is suspended; no call when already active |
| `pause()` | `suspend()` |
| `resume()` | `resume()` |
| `stop()` | `suspend()` |
| `dispose()` | `dispose()` |

If engine initialization fails, input is not attached and remains `DETACHED`.

## Frame order

The game loop calls input before game logic:

1. Begin the input cycle (`beginCycle()`).
2. Calculate frame timing.
3. Execute the update hook.
4. Execute the render hook unless paused or stopped.
5. Schedule the next animation frame.

When no controller is attached, the loop behaves exactly as in feature 001.

## Paused and stopped behavior

While the engine is paused or stopped, input is suspended: listeners are removed, held
state and edges are cleared, and snapshots report no active actions. Events arriving in
this period cannot affect game logic.

## Disposal behavior

Engine disposal disposes the attached controller, removes all platform listeners and
leaves the input reference in a terminal `DISPOSED` state. Later engine operations fail
as defined in feature 001; later input operations fail with `INPUT_DISPOSED`.
