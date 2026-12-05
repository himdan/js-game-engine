# Quickstart: MVP Game

## Prerequisites

- Docker and Docker Compose
- Run commands from repository root

## Targeted tests

```sh
docker compose run --rm engine-tests node --test tests/integration/mvp-game.test.js tests/integration/mvp-game-determinism.test.js
```

## Full validation

```sh
docker compose run --rm engine-tests npm test
```

## Smoke demo

```sh
docker compose up --build
# open http://localhost:8080/examples/mvp-game/
```

## Expected outcomes

- Player moves with documented controls; pickups/triggers and obstacles behave deterministically.
- Camera follows the player; world and screen-space renderables draw through public render APIs.
- Scripted headless runs produce identical state/render output.
- Only public exports are imported; no runtime dependencies or core changes are required.
