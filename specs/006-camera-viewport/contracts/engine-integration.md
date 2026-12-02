# Engine Integration Contract: Camera and Viewport

## Registration

| Member | Signature | Behavior |
|---|---|---|
| Attach cameras | `engine.attachCameras(manager)` | Registers one `CameraManager`; allowed only while the engine is `CREATED` and no camera manager is attached. A second registration rejects with `EngineError.INVALID_TRANSITION`. |
| Read cameras | `engine.cameras` | Read-only reference to the attached manager, or `null` when none is attached. |
| Game loop | `loop.setScenes(manager)` | Existing scene setter is unchanged; camera management adds no game loop hook. |

No new top-level configuration key is introduced. The closed configuration contract from
feature 001 remains unchanged. The camera manager is optional: an engine without one behaves
exactly as in features 001 through 005.

## Entity manager observer hook

| Member | Signature | Behavior |
|---|---|---|
| Attach observer | `entityManager.attachCameraObserver(observer)` | Optional, idempotent registration of a camera observer on `EntityManager`. A different observer while one is attached rejects `INVALID_TRANSITION`. |
| Entity destroyed | `observer.onEntityDestroyed(entityId)` | Called after an entity is removed from the registry; the camera manager removes the matching camera and promotes the first remaining camera when the destroyed camera was active. |
| Entity manager disposed | `observer.onEntityManagerDisposed()` | Called after the entity manager disposes its registry; the camera manager unlinks the observer only. |

The hook is independent from `attachTransformObserver()`. A manager that implements only the
camera hook is valid; a manager with both hooks receives both notification streams.

## Lifecycle mapping

| Engine call | Camera manager call | Camera data effect |
|---|---|---|
| `initialize()` | `attach()` when `DETACHED` | None |
| `start()` / `resume()` | `resume()` when `SUSPENDED` | None |
| `pause()` / `stop()` | `suspend()` when `ACTIVE` | None |
| Hidden visibility | `pause()` through the existing visibility controller | None |
| Visible visibility | `resume()` through the existing visibility controller | None |
| `dispose()` | `dispose()` once | Clears all cameras, bounds and active selection |

Camera reads and projections remain available while the engine is paused or stopped.

## Disposal order

Engine disposal order is scenes → entities → transforms → cameras → renderer → input. Entity
notifications therefore reach both observers before entity state is fully discarded, and camera
disposal occurs after transform disposal. Disposal is idempotent at the engine and manager level.

## Diagnostics boundary

`engine.info` remains unchanged. Camera diagnostics are accessed through
`engine.cameras.diagnostics` or `manager.diagnostics` only.
