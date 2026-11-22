# Public API Contract: Engine

This is the public surface for the v1 Engine Core. Internal modules are not part of
this contract.

## Class `Engine`

| Member | Signature | Behavior |
|---|---|---|
| Constructor | `new Engine(config)` | Stores a normalized copy of validated configuration; state is `CREATED`; no loop is started |
| Initialize | `await engine.initialize()` | Resolves after config validation, feature detection and renderer setup; rejects with `EngineError` |
| Start | `engine.start()` | Moves `INITIALIZED` → `RUNNING`, initializes timing and schedules exactly one loop |
| Pause | `engine.pause()` | Moves `RUNNING` → `PAUSED`; stops updates and rendering; retains game state |
| Resume | `engine.resume()` | Moves `PAUSED` → `RUNNING`; resets timing reference before the first frame |
| Stop | `engine.stop()` | Moves to terminal `STOPPED`; cancels pending frame and releases scheduling state |
| Dispose | `engine.dispose()` | Moves to `DISPOSED`; cancels scheduling, removes listeners, disposes renderer |
| State | `engine.state` | Read-only current `LifecycleState` value |
| Info | `engine.info` | Read-only frozen `RuntimeInfo` snapshot |

Only `initialize()` is asynchronous. All lifecycle controls are synchronous and
throw `EngineError` on invalid transitions.

## Debug channel

Fallback diagnostics are emitted through `console.debug` whenever an invalid value
uses a documented fallback. Each notice includes a stable code, the affected field
name, the supplied value and the applied fallback. `Configuration.debug` enables
additional verbose lifecycle notices; it does not suppress fallback diagnostics.
Consumers MUST NOT rely on exact message wording.

## RuntimeInfo shape

`state`, `frameNumber`, `deltaTime`, `elapsedRuntime`, `fps`, `targetFPS`,
`canvasWidth`, `canvasHeight`.

## Error behavior

Failures use `EngineError` with stable `code`, human-readable `message`, `phase`
and optional `details`. Codes are defined in `lifecycle.md`. Consumers MUST NOT rely
on message wording for control flow. Runtime failures from update or render hooks
follow the additional behavior defined in `lifecycle.md`.

## Usage sketch

```javascript
const engine = new Engine({ canvas: "#game-canvas", width: 1280, height: 720 });
await engine.initialize();
engine.start();
engine.pause();
engine.resume();
engine.stop();
engine.dispose();
```

This sketch illustrates call order only; final signatures are those in the table above.
