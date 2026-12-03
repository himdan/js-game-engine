# Engine Integration Contract: Physics

## Registration

| Member | Signature | Behavior |
|---|---|---|
| Attach physics | `engine.attachPhysics(manager)` | Registers one `PhysicsManager`; allowed only while the engine is `CREATED` and no physics manager is attached. A second registration rejects with `EngineError.INVALID_TRANSITION`. |
| Read physics | `engine.physics` | Read-only reference to the attached manager, or `null` when none is attached. |
| Game loop | `loop.setScenes(manager)` | Existing scene setter is unchanged; physics adds no game loop hook. |

No new top-level configuration key is introduced. The closed configuration contract from feature
001 remains unchanged. The physics manager is optional: an engine without one behaves exactly as in
features 001 through 007.

## Lifecycle mapping

| Engine call | Physics manager call | Collider data effect |
|---|---|---|
| `initialize()` | `attach()` when `DETACHED` | None |
| `start()` / `resume()` | `resume()` when `SUSPENDED` | None |
| `pause()` / `stop()` | `suspend()` when `ACTIVE` | None |
| Hidden visibility | `pause()` through the existing visibility controller | None |
| Visible visibility | `resume()` through the existing visibility controller | None |
| `dispose()` | `dispose()` once | Clears all active records and retires identities |

Collider reads, explicit updates and explicit steps remain available while the engine is paused or
stopped. Lifecycle mapping alone never changes a pose, velocity, shape, enabled state, overlap set,
observation or identity; only explicit manager mutations and accepted steps do. Engine visibility
handling never invents a step.

## Disposal order

Engine disposal order is scenes → entities → transforms → cameras → assets → physics → renderer →
input. Physics disposal occurs after asset disposal and before renderer disposal. Disposal is
idempotent at both the engine and manager level, and an engine without a physics manager skips this
step.

## Diagnostics boundary

`engine.info` remains unchanged. Physics diagnostics are accessed through
`engine.physics.diagnostics` or `manager.diagnostics` only.

## Public exports

`src/index.js` exports `Collider`, `PhysicsManager`, `ColliderState`, `PhysicsManagerState`,
`PhysicsDiagnostics`, `PhysicsError` and `PHYSICS_ERROR_CODES`. No internal helper, registry, collision
routine or manager private field is exported.
