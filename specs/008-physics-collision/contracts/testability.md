# Testability Contract: Physics

Physics behavior MUST be verifiable without a browser, wall-clock time, rendering surface, network,
file system access, game-specific code or runtime dependency. Tests use the built-in `node:test`
runner through Docker Compose.

## Deterministic inputs

- Names, opaque owners, shapes, options, target identities and step durations are supplied directly
  by tests.
- Motion advances only through explicit `step(delta)` calls; no test depends on `Date.now()`,
  `performance.now()`, `requestAnimationFrame`, timers, `fetch`, `Image`, DOM globals or a real
  canvas context in the runtime path.
- Engine tests inject the existing scheduler, renderer, clock, document and visibility fakes.
- Snapshot assertions compare exact frozen field order and caller-supplied reference identity where
  opacity matters. Two managers driven by the same registration, update and step sequence must
  produce identical poses, pairs and transition arrays.

## Test doubles

| Fake | Purpose |
|---|---|
| `FakeColliderOwner` | Supplies deterministic opaque owner references and verifies identity is preserved without copying, freezing or interpretation |
| `ShapeFixture` | Supplies rectangle, circle and mixed-shape geometry for overlap, entering, exiting, edge and tangent cases |
| `FakeManagerTarget` | Supplies foreign handles, unknown integers, released identities and malformed targets |
| Existing renderer/input/document/visibility fakes | Keep engine lifecycle tests headless and controlled |

A test double must not import physics core, expose mutable manager internals or interpret an owner.
It may only provide inputs and observe public outcomes.

## Required fixture coverage

| Area | Required cases |
|---|---|
| Static overlap | Rectangle–rectangle, circle–circle and rectangle–circle overlap and non-overlap, including strict edge and tangent contact |
| Entering | Non-overlapping colliders that overlap after one explicit step, reported once in ascending id order |
| Exiting | Overlapping colliders that separate after one explicit step, with the pair removed from `currentPairs` |
| Disabled exclusion | Disabled collider stays readable, does not move and contributes no current or transition pair |
| Released exclusion | Released identity is retired, contributes no pair, cannot be revived and frees its name while keeping its id reserved |
| Duplicate and foreign targets | Duplicate active name, malformed target, unknown integer, foreign handle, released target and destroyed target each report the documented code and leave state unchanged |
| Invalid steps | Missing, zero, negative, non-finite and non-numeric `delta` reject atomically with no pose, step-count or observation change |
| Post-disposal behavior | First disposal clears records, repeated disposal is a no-op, diagnostics remain readable, later mutations reject and reads return empty collision data |

## Validation commands

```sh
docker compose run --rm engine-tests npm test
docker compose run --rm engine-tests node --test tests/unit/physics.test.js
docker compose run --rm engine-tests node --test tests/integration/physics-engine.test.js
docker compose run --rm engine-tests node --test tests/integration/physics-soak.test.js
```

Docker Compose is the only required validation environment; no host Node.js or npm installation is
required.

## Soak shape

The soak test uses 1,000 registered colliders, 1,000 explicit steps, 10,000 collider, collision and
diagnostics reads and 100 lifecycle cycles with visibility transitions. It asserts correct final
poses, overlap sets and transition observations, unchanged earlier snapshots, exact diagnostics field
order, deep freezing and mean read handoff below 0.167 ms. Mean handoff is measured with
`node:perf_hooks` in tests only; the runtime never reads a clock. A fresh engine is used per cycle
where the engine lifecycle is terminal.

## Isolation checks

- No physics module imports renderer, scene, input, asset, DOM, network or browser modules.
- No physics import appears in renderer, scene, input, asset, DOM, network or browser modules;
  `Engine` and `src/index.js` import only the public physics boundary.
- `package.json` keeps `"dependencies": {}` and the existing test and serve scripts; the runtime has
  zero declared dependencies and uses only built-in language facilities.
- Syntax checks cover `src`, `tests` and `examples`.
- Runtime validation confirms no physics module installs a game-loop hook or requires renderer,
  scene, input, asset, DOM, network or wall-clock access.
