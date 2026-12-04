# Quickstart: Rendering

## Prerequisites

- Docker and Docker Compose
- Run commands from repository root

## Targeted tests

```sh
docker compose run --rm engine-tests node --test tests/unit/render.test.js tests/unit/render-validation.test.js tests/unit/render-math.test.js tests/unit/render-errors.test.js tests/unit/diagnostics-render.test.js
docker compose run --rm engine-tests node --test tests/integration/render-engine.test.js tests/integration/render-camera.test.js tests/integration/render-soak.test.js
```

## Full validation

```sh
docker compose run --rm engine-tests npm test
```

## Smoke demo

```sh
docker compose up --build
# open http://localhost:8080/examples/render-demo/
```

## Expected outcomes

- Register, update, and state reads return frozen snapshots; invalid definitions, duplicate names, invalid patches, invalid image source shapes, and invalid resizes reject atomically with stable errors.
- Draw eligibility is live + visible + drawable; no viewport culling occurs. `skippedLastFrame` counts only eligible visible `IMAGE` renderables whose valid source is unavailable.
- Frame order is deterministic: `beginFrame`, scene render, render manager draw, render hook, `endFrame`.
- `WORLD` renderables follow the canonical 006 camera projection and fall back to identity when no active camera exists; `SCREEN` renderables remain viewport-fixed.
- Diagnostics are frozen, bounded, observational, and readable after disposal.
- Existing engine and subsystem tests pass with no regressions; `engine.info` is unchanged.
