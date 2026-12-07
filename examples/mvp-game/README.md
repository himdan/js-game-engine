# MVP Game

Small playable 2D demo built with the engine's **public API only** (`../../src/index.js` exports). No core modules were changed and no runtime dependencies were added.

## Goal

Move the player to collect the pickup. Avoid the wall obstacle. Score increases when the pickup is collected.

## Controls

| Action | Keyboard | Pointer/Touch |
|---|---|---|
| Move left | ArrowLeft / A | Drag left side |
| Move right | ArrowRight / D | Drag right side |
| Move up | ArrowUp / W | Drag upper side |
| Move down | ArrowDown / S | Drag lower side |
| Pause / Resume | Escape / P | Pause button |
| Restart | R | Restart button |

Controls reset on blur/focus loss (documented behavior). Scripted/headless tests use action names (`left`, `right`, `up`, `down`, `pause`, `restart`).

## Architecture (public APIs only)

- `Engine` + `Scene`/`SceneManager`: lifecycle and scene activation.
- `EntityManager`: player/pickup/wall entities and components.
- `TransformManager`: local positions and deterministic movement.
- `Input` (browser adapter): mapped actions; headless harness uses scripted frames.
- `CameraManager`: follows player; world-space rendering uses camera projection.
- `AssetLoaderManager` / `AssetManager`: image load through injected capabilities (fake in tests, browser adapter in demo).
- `PhysicsManager`: bodies/colliders registered for player/pickup/wall (trigger/solid demonstration).
- `RenderManager`: world-space shapes and screen-space HUD text.

## Injected capabilities

The game logic receives capabilities; it does not call DOM/network APIs directly.
- `image.decode` (`{ source } -> image payload`) - used by image loader adapter.
- `text.read` (optional) - adapter support for browser capability module.

Browser adapters live in `capabilities.js`. Tests use deterministic fakes.

## Determinism

Headless runs use fixed delta (`1/60`) and scripted input frames (`runScript`). Two identical runs produce identical serialized state/render command output.

## Run

```sh
# from repo root
docker compose up --build
# open http://localhost:8080/examples/mvp-game/
```

## Tests (Docker)

```sh
docker compose run --rm engine-tests node --test tests/integration/mvp-game.test.js tests/integration/mvp-game-determinism.test.js
```
