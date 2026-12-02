# Quickstart and Validation Guide: Transform Management

This guide defines how Transform Management is validated end to end. It assumes the Docker
Compose environment from feature 001 is available; no host Node.js installation is required.

## Prerequisites

- Docker Engine with the Docker Compose plugin.
- Repository root as the working directory.
- No runtime dependencies or npm install step.

## Development environment

```sh
docker compose run --rm engine-tests npm test
docker compose up --build engine-demo
```

The first command runs all unit and integration tests. The second serves the browser demos at
<http://localhost:8080/>; the transform demo will be available at
<http://localhost:8080/examples/transform-demo/>.

## Validation scenarios

### 1. Registration and local values

- Register several entities and verify identities are listed in registration order.
- Read a fresh transform and verify `{ position: { x: 0, y: 0 }, rotation: 0, scale: 1 }`.
- Set position, rotation and scale independently and verify unrelated fields and entities are
  unchanged.
- Verify earlier snapshots remain frozen and unchanged after later updates.
- Re-register an identity, target an unknown or destroyed transform, and pass a foreign transform;
  verify each rejection reports a stable code and leaves state unchanged.

Expected outcomes: [`contracts/transform-api.md`](./contracts/transform-api.md) and
[`contracts/errors.md`](./contracts/errors.md).

### 2. Parent and child hierarchies

- Set a parent and verify `getParent`, `getChildren` and `relationships.children` ordering.
- Move the parent and verify the child's world transform changes while its local values stay
  stable.
- Clear the parent and verify the child becomes a root with world equal to local.
- Attempt self-parenting and descendant parenting and verify both reject with `CYCLE_DETECTED`.
- Attempt a parent from another manager and verify `FOREIGN_TRANSFORM` with no hierarchy change.

Expected outcomes: [`contracts/hierarchy.md`](./contracts/hierarchy.md) and
[`contracts/math.md`](./contracts/math.md).

### 3. Deterministic world transforms

- Build a three-level chain and read the world transform twice; verify equivalent frozen
  snapshots.
- Change a middle ancestor and verify descendant world reads reflect the change on the next read.
- Verify the originally returned snapshot did not change.
- Verify a root world snapshot equals its local snapshot and no matrix is exposed.
- Verify parent scale and child rotation compose in the fixed root-to-child order.

Expected outcomes: [`contracts/math.md`](./contracts/math.md) and
[`contracts/transform-api.md`](./contracts/transform-api.md).

### 4. Invalid operations and diagnostics

- Submit non-finite coordinates, non-finite rotation, zero scale and a wrong target type.
- Verify each rejection names the offending field (`x`, `y`, `rotation`, `scale` or `target`) and
  leaves every value and parent link unchanged.
- Inspect diagnostics and verify the exact snapshot fields `state`, `transformCount`,
  `transformIds`, `rootIds`, `relationships`, `lastOperation` and `lastFailure`.
- Verify successful setters, parent changes and world reads create operation records while
  successful local, parent and children reads do not.
- Verify rejected operations update both `lastOperation` and `lastFailure` with the same code,
  phase and field.

Expected outcomes: [`contracts/errors.md`](./contracts/errors.md) and
[`contracts/diagnostics.md`](./contracts/diagnostics.md).

### 5. Entity destruction and disposal

- Destroy a parent and verify direct children become roots with unchanged local values and
  preserved registration order.
- Verify grandchildren remain attached to their live parent and no unrelated transform changes.
- Dispose the manager and verify zero live records, rejected later operations and readable
  diagnostics with `state: 'DISPOSED'`.
- Create a fresh manager and verify it starts empty and accepts new registrations.

Expected outcomes: [`contracts/hierarchy.md`](./contracts/hierarchy.md),
[`contracts/transform-api.md`](./contracts/transform-api.md) and
[`contracts/diagnostics.md`](./contracts/diagnostics.md).

### 6. Engine lifecycle and isolation

- Attach an entity manager and transform manager, initialize, start, pause, resume and stop the
  engine.
- Verify transforms, parent links and world reads are equivalent at every step.
- Verify entity destruction notifications detach children before transform disposal.
- Verify engine disposal follows scenes → entities → transforms → renderer → input and disposes
  the transform manager once.
- Verify an engine without a transform manager behaves exactly as in features 001–004 and that
  `engine.info` is unchanged.

Expected outcomes: [`contracts/engine-integration.md`](./contracts/engine-integration.md).

### 7. Soak and performance

```sh
docker compose run --rm engine-tests node --test tests/integration/transform-soak.test.js
```

Expected outcomes: 1,000 entities, 1,000 updates, 10,000 world reads and 100 pause → resume →
stop → start cycles plus visibility transitions complete with no stale parent links, no broken
snapshots, exact diagnostics fields and mean world-read handoff below 0.167 ms, measured from
the start to the end of the read loop with a test-only benchmark clock.

## Browser demonstration

With `engine-demo` running, open <http://localhost:8080/examples/transform-demo/>. Register a
few entities, build a parent/child chain, then move and rotate the parent to see descendant world
snapshots update while child local values stay fixed. Clear the parent to see the child become a
root, attempt a self-parent link to see `CYCLE_DETECTED`, and pause the engine to confirm the
hierarchy is unchanged. The demo uses only the public API in
[`contracts/transform-api.md`](./contracts/transform-api.md).

## Reference

- Feature requirements and success criteria: [`spec.md`](./spec.md)
- Transform definitions and state rules: [`data-model.md`](./data-model.md)
- Decisions and rejected alternatives: [`research.md`](./research.md)
- Deterministic test doubles: [`contracts/testability.md`](./contracts/testability.md)
