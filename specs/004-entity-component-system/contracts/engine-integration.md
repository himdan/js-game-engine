# Engine Integration Contract: Entity and Component System

## Registration

| Member | Signature | Behavior |
|---|---|---|
| Attach entities | `engine.attachEntities(manager)` | Registers one `EntityManager`; allowed only while the engine is `CREATED` and no manager is attached. A second registration is rejected with `INVALID_TRANSITION`. |
| Read entities | `engine.entities` | Read-only reference to the attached manager, or `null` when none is attached. |
| Game loop | `loop.setScenes(manager)` | Existing scene setter is unchanged; entity management adds no game loop hook. |

No new top-level configuration key is introduced. The closed configuration contract from
feature 001 remains unchanged. The manager is optional: an engine without one behaves
exactly as in features 001–003.

## Lifecycle mapping

| Engine operation | Entity manager operation | Entity effect |
|---|---|---|
| `initialize()` | `attach()` after visibility setup and before scene and input attachment | None |
| `start()` | `resume()` when the manager is `SUSPENDED` | None |
| `pause()` | `suspend()` when the manager is `ACTIVE` | None |
| `resume()` | `resume()` when the manager is `SUSPENDED` | None |
| `stop()` | `suspend()` when the manager is `ACTIVE` | None |
| `dispose()` | `dispose()` once | Every entity destroyed and every component released once |

`attach()` is idempotent when called again with the same manager while the engine is still
`CREATED`, so an engine initialization that fails later can be retried. A failed
initialization leaves entities unchanged and schedules no frame.

## Paused and stopped behavior

While the engine is paused or stopped, the manager is `SUSPENDED` and diagnostics report that
state. Entities remain `LIVE` with unchanged identities, component names and values. Entity
operations are still accepted while suspended because no system iteration is frame-driven in
this increment. Resuming changes only the manager state.

## Disposal behavior

Engine disposal disposes the manager and every live entity exactly once. Entities are
disposed after scenes and before the renderer and input controller, so release callbacks can
still use engine-provided dependencies if needed, but no new frame is scheduled. The manager
reference remains readable but terminal; later mutating operations fail with
`MANAGER_DISPOSED`. Diagnostics stay readable at `engine.entities.diagnostics`; no entity
fields are added to the feature 001 `engine.info` diagnostic shape.

## Frame behavior

No frame handoff is added. `GameLoop` imports no entity module, and the relative order of
input begin, timing, update hook, scene update, renderer begin, scene render, render hook and
frame end remains exactly as defined by features 001 and 003. Systems that iterate queries
per frame belong to a later increment.

## Failure containment

Component release callback failures are contained by the manager and observable through
engine-level diagnostics at `engine.entities.diagnostics`. They never become engine runtime
failures and never stop the loop. Failures in engine-owned phases remain governed by the
feature 001 runtime failure contract.
