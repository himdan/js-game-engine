# Testability Contract: Transform Management

## Determinism rules

All behavior MUST be verifiable without a browser, wall-clock time, a rendering surface or
network access. Tests inject entity identities, local values, parent links and observer
checkpoints. No API reads `Date`, `performance.now()`, `Math.random()`, the DOM, global singleton
state or network state. `Math.cos` and `Math.sin` are used only for the deterministic rotation
helper in [`math.md`](./math.md).

## Test doubles

### `FakeTransformObserver`

| Member | Behavior |
|---|---|
| Constructor | `new FakeTransformObserver(options = {})` creates an observer with an injected monotonic sequence and empty `calls` |
| `calls` | Frozen snapshot of recorded notifications in sequence order |
| `onEntityDestroyed(entityId)` | Records `{ sequence, action: 'destroy', entityId }`; does not throw for unknown identities |
| `onEntityManagerDisposed()` | Records `{ sequence, action: 'dispose' }` once per notification |

The fake stands in for a transform manager when verifying the optional `EntityManager` observer
hook. It proves that destroy notifications carry the destroyed identity, that disposal
notification arrives once, and that feature 004 entity behavior is unchanged when no observer is
attached.

### `FakeEntitySink`

| Member | Behavior |
|---|---|
| Constructor | `new FakeEntitySink(options = {})` starts with a fresh `e1`, `e2`, … counter and no attached observer |
| `attachTransformObserver(observer)` | Stores one observer idempotently; a different observer is rejected with `INVALID_TRANSITION` |
| `create()` | Returns the next deterministic identity string without creating a transform |
| `destroy(entityId)` | Removes the identity from its live set, then calls `observer.onEntityDestroyed(entityId)` when attached |
| `dispose()` | Calls `observer.onEntityManagerDisposed()` once when attached, then clears its live set |
| `sample(label, manager)` | Stores `{ label, state, transformIds, rootIds, operation, failure }` from `manager.diagnostics` without mutating the manager |
| `samples` | Frozen snapshot of samples in injected call order |

The fake is a test-side entity source and sink, not an engine type. It lets transform tests drive
entity destruction and entity manager disposal without a renderer, browser or scheduler.

## Fixture rules

- Each test creates a fresh `TransformManager`; no shared registry or counter is used.
- Identities are asserted as `e1`, `e2`, `e3` in registration order.
- Local fixtures use small explicit values such as `{ x: 0, y: 0 }`, `rotation: 0`, `scale: 1`,
  then fixed replacements such as `{ x: 3, y: 4 }`, `Math.PI / 2` and `2`.
- Parent fixtures are explicit so cycle tests can name the exact ancestor or descendant.
- Snapshot assertions compare nested `position`, `rotation`, `scale` and frozen identity arrays;
  they never depend on object identity across changes.
- Engine integration tests use the existing fake renderer, document, clock and scheduler from
  earlier features; no real animation frame is scheduled.
- Soak tests inject counts and loops rather than timing thresholds except for the single
  mean-handoff performance assertion.

## Required assertion points

| Scenario | Observable evidence |
|---|---|
| Registration and isolation | `manager.transformIds`, unchanged snapshots for untouched identities |
| Local updates | Only the targeted field changes; frozen earlier snapshots stay unchanged |
| Hierarchy | `getParent`, `getChildren`, `rootIds` and `relationships.children` in registration order |
| World reads | Ancestor chain reflected in `getWorld`; root world equals local; no matrix exposed |
| Invalid input | `TransformError.code`, `phase`, `field` and unchanged values/parent links |
| Cycles and foreign links | `CYCLE_DETECTED` or `FOREIGN_TRANSFORM` with unchanged hierarchy |
| Destruction and disposal | Direct children become roots with unchanged locals; all records cleared; diagnostics still readable |
| Engine lifecycle | Unchanged values across pause/resume/stop; exact disposal order and observer notifications |
| Diagnostics | Exact snapshot and record fields, latest operation/failure, readability after disposal |

## Soak and performance

The soak fixture registers 1,000 entities, applies 1,000 local or parent updates, performs 10,000
world reads and runs 100 pause → resume → stop → start cycles plus hidden/visible visibility
transitions. Mean world-read handoff MUST stay below 0.167 ms (1 percent of a 16.67 ms frame
budget). The test-only benchmark boundary starts immediately before the 10,000-read loop and
ends immediately after it using `node:perf_hooks.performance.now()`; elapsed time divided by
10,000 is the mean. No clock, timer or wall-clock dependency is exposed by the transform API.

## Validation commands

```sh
docker compose run --rm engine-tests npm test
docker compose run --rm engine-tests node --test tests/integration/transform-soak.test.js
```

The full suite includes unit tests, integration tests and the soak test. No npm install step or
host runtime is required.
