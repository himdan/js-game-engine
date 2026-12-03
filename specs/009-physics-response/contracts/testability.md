# Testability Contract: Physics Response

Extends 008 testability. All validation runs in Docker Compose; no host Node/npm install, no browser, no wall-clock, no network, no runtime dependencies.

## Deterministic inputs

- Body type, mass, restitution, shapes, poses, velocities, and step deltas are explicit test values.
- Response outcomes are asserted by exact numeric expectations or documented deterministic formulas.
- Identical sequences on fresh managers must produce identical snapshots, observations, and diagnostics.

## Required coverage

| Area | Tests |
|---|---|
| Body defaults/validation | Unit: register/setBody defaults, invalid bodyType/mass/restitution, atomic rejection |
| Response math | Unit: impulse, restitution min, normal/penetration, positional correction, separating pairs |
| Step behavior | Unit/integration: dynamic-dynamic/static/kinematic pairs, disabled/released exclusion, non-finite guard |
| Compatibility | Unit/integration: 008-style registrations unchanged, observation field order unchanged |
| Diagnostics | Unit/integration: `setBody` operation, read-only diagnostics/collisions, frozen snapshots |
| Lifecycle/engine | Integration: attach/lifecycle/disposal mapping unchanged, engine.info unchanged |
| Soak | Integration: 1,000 colliders/1,000 steps deterministic, 10,000 reads no history growth |

## Fakes/fixtures

Reuse `tests/fakes/physics-fixtures.js`; extend with body property helpers and deterministic response scenarios as needed. No new runtime fakes.