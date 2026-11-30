# Quickstart and Validation Guide: Entity and Component System

This guide defines how the Entity and Component System is validated end to end. It assumes
the Docker Compose environment from feature 001 is available; no host Node.js installation
is required.

## Prerequisites

- Docker Engine with the Docker Compose plugin.
- Repository root as the working directory.
- No runtime dependencies or npm install step.

## Development environment

```sh
docker compose run --rm engine-tests npm test
docker compose up --build engine-demo
```

The first command runs all unit and integration tests. The second serves the browser demos
at <http://localhost:8080/>; the Entity/Component demo will be available at
<http://localhost:8080/examples/entity-demo/>.

## Validation scenarios

### 1. Identity and creation

- Create several entities and verify identities are unique, stable and listed in creation
  order.
- Destroy one entity, create another and verify the destroyed identity is never reused.
- Resolve an entity by identity and by reference; verify unknown, destroyed and foreign
  targets are rejected with stable codes.
- Verify a fresh manager after disposal starts empty with a fresh identity counter.

Expected outcomes: [`contracts/entity-api.md`](./contracts/entity-api.md) and
[`contracts/lifecycle.md`](./contracts/lifecycle.md).

### 2. Composition and atomic replacement

- Attach two differently named components and read them back by name.
- Replace one component and verify the other entity and other names are unchanged.
- Verify the replaced value receives exactly one `replace` release callback and the new value
  is readable immediately.
- Remove a component and verify the remaining components stay attached.
- Read and remove an absent component and verify both reject with `UNKNOWN_COMPONENT`.
- Reject invalid names and invalid values and verify the entity is unchanged.

Expected outcomes: [`contracts/entity-api.md`](./contracts/entity-api.md) and
[`contracts/errors.md`](./contracts/errors.md).

### 3. Deterministic queries

- Create entities with overlapping component sets and query for one and several required
  names.
- Verify every result holds all requirements and no matching entity is omitted.
- Verify repeated queries return identical frozen identity arrays.
- Attach and remove components between queries and verify results update only on the next
  query.
- Verify an unmatched query returns an empty array and an invalid requirement rejects with
  `INVALID_QUERY`.

Expected outcomes: [`contracts/entity-api.md`](./contracts/entity-api.md) and
[`contracts/diagnostics.md`](./contracts/diagnostics.md).

### 4. Release failures and reentrancy

- Attach a component whose release callback throws once and replace it.
- Verify the operation succeeds, the failure is recorded as `RELEASE_FAILED`, and remaining
  releases still run during entity destruction and manager disposal.
- Attempt a mutation from inside a release callback and verify `REENTRANT_RELEASE`.
- Verify read access and diagnostics remain available during callback execution.

Expected outcomes: [`contracts/lifecycle.md`](./contracts/lifecycle.md),
[`contracts/errors.md`](./contracts/errors.md) and
[`contracts/diagnostics.md`](./contracts/diagnostics.md).

### 5. Engine lifecycle and isolation

- Attach a manager, initialize, start, pause, resume and stop the engine.
- Verify entity identities, component names and values are unchanged at every step.
- Verify engine disposal destroys every entity once and later operations reject.
- Verify an engine without an attached manager behaves exactly as in features 001–003.

Expected outcomes: [`contracts/engine-integration.md`](./contracts/engine-integration.md).

### 6. Soak and performance

```sh
docker compose run --rm engine-tests node --test tests/integration/entity-soak.test.js
```

Expected outcomes: 1,000 entities, 10,000 queries, 1,000 component operations and 100
engine pause/resume cycles complete with no duplicate identities, no stale query matches,
exactly-once release and mean query handoff below 0.167 ms.

## Browser demonstration

With `engine-demo` running, open <http://localhost:8080/examples/entity-demo/>. Create a few
entities, attach `position` and `health` components, query for entities that have both, then
replace and remove components to see the live composition and diagnostics update. Pause the
engine to confirm the entity list is unchanged, then dispose to leave the page inert. The
demo uses only the public API in [`contracts/entity-api.md`](./contracts/entity-api.md).

## Reference

- Feature requirements and success criteria: [`spec.md`](./spec.md)
- Entity definitions and state rules: [`data-model.md`](./data-model.md)
- Decisions and rejected alternatives: [`research.md`](./research.md)
- Deterministic test doubles: [`contracts/testability.md`](./contracts/testability.md)
