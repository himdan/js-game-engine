# Render Testability Contract

## Deterministic controls

- Fake renderer captures `beginFrame`, draw calls, `endFrame`, `resize`, `dispose`, and invalid resize attempts.
- Fake camera manager/snapshots provide deterministic active camera state, including no-active-camera fallback.
- Fake asset manager provides deterministic handle/id/name resolution and unavailable-source cases.
- No DOM/canvas/network/wall-clock dependency required for unit/integration logic tests.

## Required coverage

- Unit: validation, atomic rejection, duplicate names, patch semantics, image source shapes, ordering, eligibility/no culling, camera projection reuse, style defaults, state transitions, diagnostics, errors, and resize validation.
- Integration: engine attach/lifecycle, frame order with scene render and render hook, camera-aware world/screen drawing, asset-backed image skipping, invalid resize containment.
- Soak: many renderables/frames/diagnostics reads; bounded memory/diagnostics behavior.

## Validation commands

```sh
docker compose run --rm engine-tests npm test
docker compose run --rm engine-tests node --test tests/unit/render*.js tests/unit/diagnostics-render.test.js
docker compose run --rm engine-tests node --test tests/integration/render-engine.test.js tests/integration/render-camera.test.js tests/integration/render-soak.test.js
```

Assertions compare frozen snapshots and captured draw commands, not real canvas pixels. Reading diagnostics during a soak run must not change render state or operation history.
