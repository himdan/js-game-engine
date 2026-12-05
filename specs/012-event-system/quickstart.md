# Quickstart: Event System

## Prerequisites

- Docker and Docker Compose
- Run commands from repository root

## Targeted tests

```sh
docker compose run --rm engine-tests node --test tests/unit/event.test.js tests/unit/event-validation.test.js tests/unit/event-errors.test.js tests/unit/diagnostics-event.test.js
docker compose run --rm engine-tests node --test tests/integration/event-engine.test.js tests/integration/event-soak.test.js
```

## Full validation

```sh
docker compose run --rm engine-tests npm test
```

## Expected outcomes

- `EventManager` publishes in order with monotonic sequence numbers and deeply frozen snapshots.
- Invalid names/payloads and overflow reject atomically with stable `EventError` codes.
- Lifecycle transitions produce the documented frozen events; `engine.info` is unchanged.
- Diagnostics are frozen, bounded, observational, and readable after disposal.
- Existing tests pass with no regressions; zero runtime dependencies are added.
