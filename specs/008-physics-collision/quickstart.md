# Quickstart and Validation Guide: Physics and Collision

This guide defines how Physics and Collision is validated end to end. It assumes the Docker Compose
environment from feature 001 is available; no host Node.js installation or npm dependency install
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

The first command runs all unit and integration tests. Targeted suites can be run with:

```sh
docker compose run --rm engine-tests node --test tests/unit/physics.test.js
docker compose run --rm engine-tests node --test tests/integration/physics-engine.test.js
docker compose run --rm engine-tests node --test tests/integration/physics-soak.test.js
```

The second command serves repository examples at <http://localhost:8080/>; the physics demo will be
available at <http://localhost:8080/examples/physics-demo/>.

## Validation scenarios

### 1. Registration, defaults and opaque owner

- Register an axis-aligned rectangle and a circle with distinct logical names and opaque owner
  references; verify distinct positive identities in registration order, enabled state, zero
  velocity and the exact supplied pose and shape.
- Read each collider repeatedly and verify equivalent frozen descriptions that expose identity,
  name, owner, shape, pose, velocity and enabled state in a stable order without leaking internal
  records.
- Mutate a caller-owned owner reference after registration and confirm the physics layer neither
  copies, freezes nor interprets it; verify later snapshots reflect the current manager-owned
  metadata.
- Re-register a logical name and target an unknown, released or foreign handle or identity; verify
  each rejection reports a stable code and leaves records, identities and earlier snapshots
  unchanged.

Expected outcomes: [`contracts/physics-api.md`](./contracts/physics-api.md),
[`contracts/errors.md`](./contracts/errors.md) and [`data-model.md`](./data-model.md).

### 2. Explicit fixed-step motion and determinism

- Advance an enabled collider with positive velocity by one fixed step and verify position changes
  by velocity multiplied by step duration while the earlier description remains unchanged.
- Run two identical sequences of registrations, updates and steps and verify 100% identical poses,
  overlap sets and transition observations; verify repeated reads without stepping do not advance
  any operation.
- Advance with a disabled collider and verify it stays readable but does not move while enabled
  colliders continue; advance while suspended and verify the step is accepted and reads remain
  available.
- Confirm no wall-clock time, timer, frame count or game-loop hook drives simulation.

Expected outcomes: [`contracts/physics-api.md`](./contracts/physics-api.md),
[`contracts/testability.md`](./contracts/testability.md) and [`data-model.md`](./data-model.md).

### 3. Collision observations and strict overlap

- Register deterministic rectangle, circle and mixed-shape fixtures that overlap and verify current
  pairs appear exactly once in ascending identity order.
- Move fixtures into and out of overlap across steps; verify the latest observation reports the
  entered and exited pairs with the same ordering and that current pairs agree with stored poses at
  read time.
- Verify rectangles and circles that only touch at an edge or tangent point are not overlapping;
  verify no self-pairing and no pairs for disabled or released colliders.
- Read collisions repeatedly without advancing and verify the same immutable observation with no
  appended operation, then advance and verify earlier observations remain unchanged.

Expected outcomes: [`contracts/collision-math.md`](./contracts/collision-math.md),
[`contracts/physics-api.md`](./contracts/physics-api.md) and [`data-model.md`](./data-model.md).

### 4. Validation and atomic rejection

- Submit blank names, malformed shapes with non-positive or non-finite dimensions, non-finite poses
  or velocities, and steps that are missing, zero, negative, non-finite or non-numeric.
- Verify each rejection reports `code`, `message`, `phase`, `field` and frozen details with a stable
  code that distinguishes malformed, foreign, unknown, released and disposed targets.
- Compare all identities, records, poses, velocities, shapes, enabled states, overlap sets,
  transition observations and operation history before and after each rejection; verify an invalid
  step changes no collider.
- Verify successful operations after a rejection update the latest operation while the latest
  failure remains visible in diagnostics.

Expected outcomes: [`contracts/errors.md`](./contracts/errors.md) and
[`contracts/diagnostics.md`](./contracts/diagnostics.md).

### 5. Release, disposal and late updates

- Release a collider in any state and verify it leaves active tracking, its identity is retired, its
  dynamic fields are cleared and it no longer moves or contributes collision pairs.
- Deliver a late update or collision query for a released or settled collider and verify it is
  ignored or rejected without recreating a record or changing an earlier description.
- Dispose a manager with active, disabled and already-released colliders; verify an empty identity
  list, zero count, rejected later mutations, readable diagnostics and idempotent repeated
  disposal.
- Create a fresh manager after disposal and verify it starts with an empty registry and accepts a
  new registration.

Expected outcomes: [`contracts/physics-api.md`](./contracts/physics-api.md),
[`contracts/errors.md`](./contracts/errors.md) and [`data-model.md`](./data-model.md).

### 6. Engine lifecycle mapping and isolation

- Attach one physics manager while the engine is created; verify exactly one attachment and a
  read-only accessor, then initialize, start, pause, resume, stop and change visibility.
- Verify manager state maps deterministically at every transition while collider descriptions stay
  equivalent and reads and explicit updates remain available while suspended.
- Verify an engine without an attached physics manager behaves exactly as in earlier features and
  that `engine.info` is unchanged.
- Dispose the engine and verify the physics manager is disposed exactly once in the documented
  order; confirm no renderer, scene, input, asset, DOM, network or wall-clock coupling.

Expected outcomes: [`contracts/engine-integration.md`](./contracts/engine-integration.md) and
[`spec.md`](./spec.md).

### 7. Diagnostics field order, freezing and caching

- After mixed registration, stepping, release and rejection activity, verify diagnostics expose
  state, active count, ordered active identities, latest step, latest current-pair count, latest
  transition counts, latest operation and latest failure in the documented field order.
- Verify nested operation and failure records are deeply frozen and that inspection changes no
  collider value.
- Read diagnostics repeatedly with no observable change and verify the same cached snapshot object
  is returned and the operation sequence does not advance.
- Verify diagnostics remain readable and frozen after disposal, reporting the terminal state and
  empty identity list.

Expected outcomes: [`contracts/diagnostics.md`](./contracts/diagnostics.md),
[`contracts/errors.md`](./contracts/errors.md) and [`data-model.md`](./data-model.md).

### 8. Soak and performance

```sh
docker compose run --rm engine-tests node --test tests/integration/physics-soak.test.js
```

Expected outcomes: 1,000 colliders, 1,000 fixed steps, 10,000 collider, collision and diagnostics
reads and 100 lifecycle cycles complete with correct final poses, overlap sets and transition
observations, unchanged earlier snapshots, ignored late updates, exact ordered diagnostics fields
and mean read handoff below 0.167 ms (1 percent of a 16.67 ms frame budget), measured from the start
to the end of the read loop with a test-only benchmark clock.

## Browser demonstration

With `engine-demo` running, open <http://localhost:8080/examples/physics-demo/>. The demo registers
opaque 2D colliders, advances explicit fixed steps, reads collision observations and diagnostics,
releases colliders and shows live state. It uses only the public API in
[`contracts/physics-api.md`](./contracts/physics-api.md); simulation depends on no renderer
subsystem, input subsystem, asset subsystem, network or wall-clock source.

## Reference

- Feature requirements and success criteria: [`spec.md`](./spec.md)
- Collider and observation definitions: [`data-model.md`](./data-model.md)
- Decisions and rejected alternatives: [`research.md`](./research.md)
- Public physics surface: [`contracts/physics-api.md`](./contracts/physics-api.md)
- Overlap rules and pair ordering: [`contracts/collision-math.md`](./contracts/collision-math.md)
- Stable error vocabulary: [`contracts/errors.md`](./contracts/errors.md)
- Diagnostics fields and caching: [`contracts/diagnostics.md`](./contracts/diagnostics.md)
- Lifecycle mapping and disposal order: [`contracts/engine-integration.md`](./contracts/engine-integration.md)
- Deterministic test doubles and fixtures: [`contracts/testability.md`](./contracts/testability.md)
