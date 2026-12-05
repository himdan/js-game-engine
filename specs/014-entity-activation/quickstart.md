# Quickstart: Entity Activation

## Prerequisites

- Docker and Docker Compose
- Run commands from repository root

## Targeted tests

```sh
docker compose run --rm engine-tests node --test tests/unit/entity.test.js tests/unit/entity-activation.test.js tests/unit/entity-errors.test.js
docker compose run --rm engine-tests node --test tests/integration/entity-scene.test.js tests/integration/entity-activation-soak.test.js
```

## Full validation

```sh
docker compose run --rm engine-tests npm test
```

## Expected outcomes

- `setActive`/`isActive` work with strict booleans and idempotent transitions.
- Frozen entity snapshots include `active` while preserving 004 fields.
- Destroyed, foreign, unknown, and non-boolean inputs reject atomically with stable `EntityError` codes.
- Scene and engine lifecycle do not implicitly change active state.
- Existing 004 tests pass unchanged; no runtime dependencies added.
