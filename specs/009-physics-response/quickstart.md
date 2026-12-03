# Quickstart and Validation Guide: Physics Response

This guide defines how Physics Response is validated end to end. It assumes the Docker Compose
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

Targeted suites during development:

```sh
docker compose run --rm engine-tests node --test tests/unit/physics.test.js
docker compose run --rm engine-tests node --test tests/unit/physics-response.test.js
docker compose run --rm engine-tests node --test tests/unit/physics-validation.test.js
docker compose run --rm engine-tests node --test tests/unit/physics-math.test.js
docker compose run --rm engine-tests node --test tests/unit/physics-errors.test.js
docker compose run --rm engine-tests node --test tests/unit/diagnostics-physics.test.js
docker compose run --rm engine-tests node --test tests/integration/physics-engine.test.js
docker compose run --rm engine-tests node --test tests/integration/physics-diagnostics.test.js
docker compose run --rm engine-tests node --test tests/integration/physics-soak.test.js
```

## Validation scenarios

### 1. Backward-compatible defaults

- Register colliders with 008-style options (no response fields).
- Verify snapshots append `bodyType: 'KINEMATIC'`, `mass: 1`, `restitution: 0`.
- Step with velocity and verify 008 motion/observation behavior remains unchanged.

### 2. Body property validation and atomicity

- Register/update with invalid `bodyType`, non-finite/non-positive `mass`, restitution outside `0..1`, or non-plain `setBody` properties.
- Verify `PhysicsError` with stable code `INVALID_COLLIDER_VALUE`, correct `phase`/`field`, frozen details.
- Verify no collider snapshot, observation, stepCount, or diagnostics history changed except rejection/failure records.

### 3. Deterministic impulse response

- Dynamic-dynamic collision with known masses/velocities/restitution: verify exact post-step velocities/positions per contract.
- Dynamic-static collision: static unchanged, dynamic responds deterministically.
- Dynamic-kinematic collision: kinematic unchanged, dynamic responds.
- Identical sequences in fresh managers produce identical snapshots and observations.

### 4. Participation and lifecycle safety

- Disabled/released colliders do not participate in response.
- Static-static, kinematic-kinematic, static-kinematic pairs produce no response.
- Pause/resume/stop/visibility transitions do not mutate body properties.
- After dispose, diagnostics readable; mutating operations reject `MANAGER_DISPOSED`.

### 5. Diagnostics and observational reads

- `setBody` records operation; repeated `diagnostics()`/`collisions()` reads do not append operations.
- 10,000 read loop: operation history length unchanged, snapshots frozen/deeply equal by contract.

### 6. Soak and performance

- 1,000 colliders, 1,000 fixed steps including dynamic response: deterministic final state, no non-finite values.
- Mean observational read handoff below 0.167 ms in Docker.

## Final checks

```sh
docker compose run --rm engine-tests npm test
docker compose run --rm engine-tests node --check src/index.js
docker compose run --rm engine-tests node --check src/physics/PhysicsManager.js
docker compose run --rm engine-tests node --check src/physics/PhysicsMath.js
docker compose run --rm engine-tests node --check src/physics/PhysicsValidation.js
docker compose up --build engine-demo
```

Confirm `engine.info` remains unchanged and physics demo shows response behavior.