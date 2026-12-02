# Engine Integration Contract: Transform Management

## Registration

| Member | Signature | Behavior |
|---|---|---|
| Attach transforms | `engine.attachTransforms(manager)` | Registers one `TransformManager`; allowed only while the engine is `CREATED` and no transform manager is attached. A second registration is rejected with `EngineError.INVALID_TRANSITION`. |
| Read transforms | `engine.transforms` | Read-only reference to the attached manager, or `null` when none is attached. |
| Game loop | `loop.setScenes(manager)` | Existing scene setter is unchanged; transform management adds no game loop hook. |

No new top-level configuration key is introduced. The closed configuration contract from
feature 001 remains unchanged. The transform manager is optional: an engine without one behaves
exactly as in features 001–004.

## Entity manager observer hook

| Member | Signature | Behavior |
|---|---|---|
| Attach observer | `entityManager.attachTransformObserver(transformManager)` | Optional, idempotent registration of a transform observer on `EntityManager`; called by `Engine` when both managers are attached. |
| Entity destroyed notification | `entityManager.destroyEntity(target)` | Calls `observer.onEntityDestroyed(id)` after the entity is removed from the live registry, with the destroyed identity `id`. |
| Entity manager disposal notification | `entityManager.dispose()` | Calls `observer.onEntityManagerDisposed()` once after all live entities have been destroyed. |

The hook is additive and MUST NOT change feature 004 behavior when no transform manager is
attached. Repeated `attachTransformObserver()` calls with the same observer are no-ops; a different
observer while one is attached is rejected with `EngineError.INVALID_TRANSITION`. Direct calls by
client code are allowed, but the engine owns the wiring when both managers are attached.

`onEntityDestroyed(id)` marks the matching transform `DESTROYED`, removes it from the live
registry and detaches its direct children to roots with unchanged local values; unknown identities
are ignored. `onEntityManagerDisposed()` only unlinks the observer. It does **not** dispose the
transform manager: engine disposal still disposes transforms once in its own ordered phase, after
entity disposal has delivered all notifications.

## Lifecycle mapping

| Engine operation | Transform manager operation | Transform effect |
|---|---|---|
| `initialize()` | `attach()` when the manager is `DETACHED` | None |
| `start()` | `resume()` when the manager is `SUSPENDED` | None |
| `pause()` | `suspend()` when the manager is `ACTIVE` | None |
| `resume()` | `resume()` when the manager is `SUSPENDED` | None |
| `stop()` | `suspend()` when the manager is `ACTIVE` | None |
| `dispose()` | `dispose()` once | Every record becomes `DESTROYED`; all parent links cleared |

Initialization order is visibility setup, entity manager `attach()` if `DETACHED`, transform
manager `attach()` if `DETACHED`, observer wiring when both are attached, then scene and input
attachment. A failed initialization leaves transforms unchanged and schedules no frame. An
engine with an entity manager but no transform manager skips the transform steps entirely.

## Paused and stopped behavior

While the engine is paused or stopped, the manager is `SUSPENDED` and diagnostics report that
state. Local values, parent links and world reads remain unchanged. Transform operations are
still accepted while suspended because no system iteration is frame-driven in this increment.
Visibility changes are not forwarded to the transform manager and never trigger recomputation.

`attach()` is idempotent when it is called again with the same manager while the engine is still
`CREATED`, so a failed initialization can be retried. `suspend()` and `resume()` are likewise
idempotent when already in their target state; no spatial data is rewritten.

## Disposal behavior

Engine disposal uses exactly this order: **scenes → entities → transforms → renderer → input**.
Entities are disposed before transforms so the entity manager's destroy and disposal notifications
detach children before the transform manager clears records. The transform manager is then
disposed once, after the entity manager has finished.

The manager reference remains readable but terminal at `engine.transforms`. Later public
operations fail with `MANAGER_DISPOSED`; `engine.transforms.state` and
`engine.transforms.diagnostics` remain readable. Diagnostics report `state: 'DISPOSED'`, zero
live transforms, empty identity arrays and retained operation/failure records. No transform
fields are added to the feature 001 `engine.info` diagnostic shape.

## Frame behavior

No frame handoff is added. `GameLoop` imports no transform module, and the relative order of
input begin, timing, update hook, scene update, renderer begin, scene render, render hook and
frame end remains exactly as defined by features 001 and 003. World placement is resolved only
when a caller invokes `getWorld(target)`; no per-frame transform cache or mutation exists.

## Failure containment

`TransformError` failures are contained by the manager, observable through
`engine.transforms.diagnostics`, and never become engine runtime failures or stop the loop.
Engine-owned lifecycle failures remain governed by the feature 001 runtime failure contract.
When no transform manager is attached, `engine.transforms` is `null` and all other engine
behavior is unchanged.
