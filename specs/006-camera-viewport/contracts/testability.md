# Testability Contract: Camera and Viewport

Camera behavior MUST be verifiable without a browser, wall-clock time, rendering surface,
network or runtime dependency. Tests use the built-in `node:test` runner through Docker Compose.

## Deterministic inputs

- Camera values, viewport dimensions, bounds and point inputs are supplied directly.
- No test depends on `Date.now()`, `performance.now()`, `requestAnimationFrame` timing or a real
  canvas context.
- Engine tests inject the existing scheduler, renderer, clock, document and visibility fakes.
- Projection tests use exact or 1e-9-tolerant assertions for the documented math.

## Test doubles

| Fake | Purpose |
|---|---|
| `FakeEntitySink` | Deterministic entity identities plus camera observer registration and notifications |
| `FakeCameraObserver` | Records `destroy` and `dispose` notifications in deterministic sequence |
| Existing renderer/input/document fakes | Keep engine lifecycle tests headless and controlled |

A test double must implement the narrow observer contract only. It must not import camera core
or expose mutable camera internals.

## Validation commands

```sh
docker compose run --rm engine-tests npm test
docker compose run --rm engine-tests node --test tests/integration/camera-soak.test.js
```

## Soak shape

The soak test uses 1,000 cameras, 1,000 updates, 10,000 projection or inversion reads and 100
pause → resume → stop → start cycles with visibility transitions. It asserts correct point
snapshots, unchanged camera state during reads, exact diagnostics field order and mean point-read
handoff below 0.167 ms measured with a test-only benchmark clock. A fresh engine is used per
cycle where the engine lifecycle is terminal.

## Isolation checks

- No camera module imports renderer, scene, input, physics, asset, clock, network or browser
  modules.
- No camera import appears in renderer, scene, input, physics, asset, clock or platform modules.
- `package.json` keeps `"dependencies": {}` and the existing test script.
- Syntax checks cover `src`, `tests` and `examples`.
- The browser demo is served by `scripts/serve.js` and checked over HTTP at
  `http://127.0.0.1:8080/examples/camera-demo/`.
