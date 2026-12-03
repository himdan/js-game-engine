# Testability Contract: Asset Loading

Asset behavior MUST be verifiable without a browser, wall-clock time, rendering surface, network,
file system access, game-specific code or runtime dependency. Tests use the built-in `node:test`
runner through Docker Compose.

## Deterministic inputs

- Names, source references, results and failures are supplied directly by tests.
- Completions and failures are delivered explicitly through manager operations; no test depends on
  `Date.now()`, `performance.now()`, `requestAnimationFrame`, timers, `fetch`, `Image`, DOM globals
  or a real canvas context.
- Engine tests inject the existing scheduler, renderer, clock, document and visibility fakes.
- Snapshot assertions compare exact frozen fields and caller-supplied reference identity where
  opacity matters.

## Test doubles

| Fake | Purpose |
|---|---|
| `FakeAssetSource` | Supplies deterministic opaque source references and injected results or failures in a fixed order |
| `FakeAssetSink` | Records delivered results and failures by asset identity without storing manager internals |
| Existing renderer/input/document fakes | Keep engine lifecycle tests headless and controlled |

A test double must not import asset core, expose mutable manager internals or interpret a source or
result. It may only provide inputs and observe public outcomes.

## Validation commands

```sh
docker compose run --rm engine-tests npm test
docker compose run --rm engine-tests node --test tests/unit/assets.test.js
docker compose run --rm engine-tests node --test tests/integration/asset-engine.test.js
docker compose run --rm engine-tests node --test tests/integration/asset-soak.test.js
```

## Soak shape

The soak test uses 1,000 registered assets, 1,000 load-state updates, 10,000 state or diagnostics
reads and 100 pause → resume → stop → start cycles with visibility transitions. It asserts correct
settled states, unchanged snapshots during reads, ignored late completions, exact diagnostics field
order and mean read handoff below 0.167 ms measured with a test-only benchmark clock. A fresh engine
is used per cycle where the engine lifecycle is terminal.

## Isolation checks

- No asset module imports renderer, scene, input, physics, audio, animation, user interface, clock,
  network, browser or game modules.
- No asset import appears in renderer, scene, input, physics, audio, animation, user interface,
  clock or platform modules; `Engine` and `src/index.js` import only the public asset boundary.
- `package.json` keeps `"dependencies": {}` and the existing test and serve scripts.
- Syntax checks cover `src`, `tests` and `examples`.
- The browser demo is served by `scripts/serve.js` and checked over HTTP at
  `http://127.0.0.1:8080/examples/asset-demo/`.
