# Quickstart: Physics Extensions

## Prerequisites

- Docker and Docker Compose
- Run commands from repository root

## Targeted tests

```sh
docker compose run --rm engine-tests node --test tests/unit/physics.test.js tests/unit/physics-extensions.test.js tests/unit/physics-errors.test.js
docker compose run --rm engine-tests node --test tests/integration/physics-engine.test.js tests/integration/physics-events.test.js tests/integration/physics-soak.test.js
```

## Full validation

```sh
docker compose run --rm engine-tests npm test
```

## Expected outcomes

- Fixed-delta stepping with acceleration/gravity/friction is deterministic and defaults preserve 008/009 behavior.
- Point collision is boundary-inclusive; layer masks filter pairs symmetrically.
- Triggers report overlaps without changing body velocity/position.
- Collision events are frozen and published only when 012 `engine.events` is attached.
- Invalid configuration rejects atomically with stable `PhysicsError` codes; no runtime dependencies.
