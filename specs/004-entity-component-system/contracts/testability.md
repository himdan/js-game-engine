# Testability Contract: Entity and Component System

## Determinism rules

All behavior MUST be verifiable without a browser, wall-clock time, a rendering surface or
network access. Tests inject component values, release callbacks and identity expectations.
No API reads `Date`, `performance.now()`, `Math.random()`, the DOM or global singleton state.

## Test doubles

### `FakeComponent`

| Member | Behavior |
|---|---|
| Constructor | `new FakeComponent(name, options = {})` creates a plain object component with an injected `log` array and optional failure configuration |
| `attach(log)` | Records `{ sequence, action: 'attach', entityId, componentName, value }` using an injected monotonic sequence |
| `release(context)` | Records `{ sequence, action: 'release', reason, entityId, componentName }` and optionally throws an injected error once |
| `dispose(context)` | Exercised by a separate fake to verify release precedence; the default fake uses `release` only |
| `calls` | Frozen snapshot of recorded calls in sequence order |

The fake is a developer-supplied component value, not an engine type. It proves that the
manager stores opaque values and invokes release callbacks at the right time.

### `FakeEntityObserver`

| Member | Behavior |
|---|---|
| `records` | Frozen snapshot of manager diagnostics sampled at injected checkpoints |
| `sample(manager)` | Stores `{ label, state, entityIds, entityCount, componentCount, operation }` without mutating the manager |
| `failRelease(component, error, options)` | Configures a one-shot callback failure for release tests |

Sampling uses explicit labels and injected sequences, never timestamps.

## Fixture rules

- Each test creates a fresh `EntityManager`; no shared registry or counter is used.
- Entities are created explicitly; identities are asserted as `e1`, `e2`, and so on.
- Component names are short constants declared in the test file.
- Engine integration tests use the existing fake renderer, document, clock and scheduler.
  No real animation frame is scheduled.
- Soak tests inject counts and loops rather than timing thresholds except for the single
  mean-handoff performance assertion.

## Required assertion points

| Scenario | Observable evidence |
|---|---|
| Creation and identity | `entity.id`, `manager.entityIds`, uniqueness after destruction |
| Composition | `entity.componentNames`, `manager.getComponent`, replacement isolation between entities |
| Queries | Frozen identity arrays, correct matches, stable order, empty result success |
| Invalid input | `EntityError.code`, `phase`, `field` and unchanged diagnostics counts |
| Release | Exactly one recorded release per removal reason; contained failure record |
| Lifecycle | Unchanged entity data across pause/resume/stop; all entities released on engine disposal |
| Diagnostics | Correct counts, latest operation and release failure, readability after disposal |

## Validation commands

```sh
docker compose run --rm engine-tests npm test
docker compose run --rm engine-tests node --test tests/integration/entity-soak.test.js
```

The full suite includes unit tests, integration tests and the soak test. No npm install step
or host runtime is required.
