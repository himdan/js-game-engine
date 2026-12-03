# Engine Integration Contract: Asset Loading

## Registration

| Member | Signature | Behavior |
|---|---|---|
| Attach assets | `engine.attachAssets(manager)` | Registers one `AssetManager`; allowed only while the engine is `CREATED` and no asset manager is attached. A second registration rejects with `EngineError.INVALID_TRANSITION`. |
| Read assets | `engine.assets` | Read-only reference to the attached manager, or `null` when none is attached. |
| Game loop | `loop.setScenes(manager)` | Existing scene setter is unchanged; asset management adds no game loop hook. |

No new top-level configuration key is introduced. The closed configuration contract from feature
001 remains unchanged. The asset manager is optional: an engine without one behaves exactly as in
features 001 through 006.

## Lifecycle mapping

| Engine call | Asset manager call | Asset data effect |
|---|---|---|
| `initialize()` | `attach()` when `DETACHED` | None |
| `start()` / `resume()` | `resume()` when `SUSPENDED` | None |
| `pause()` / `stop()` | `suspend()` when `ACTIVE` | None |
| Hidden visibility | `pause()` through the existing visibility controller | None |
| Visible visibility | `resume()` through the existing visibility controller | None |
| `dispose()` | `dispose()` once | Clears all records, results and failures |

Asset reads and operations remain available while the engine is paused or stopped. Engine
visibility handling never cancels, settles or alters registered assets.

## Disposal order

Engine disposal order is scenes → entities → transforms → cameras → assets → renderer → input.
Asset disposal occurs after camera disposal and before renderer disposal. Disposal is idempotent at
the engine and manager level, and an engine without an asset manager skips this step.

## Diagnostics boundary

`engine.info` remains unchanged. Asset diagnostics are accessed through
`engine.assets.diagnostics` or `manager.diagnostics` only.

## Public exports

`src/index.js` exports `Asset`, `AssetManager`, `AssetState`, `AssetManagerState`,
`AssetDiagnostics`, `AssetError` and `ASSET_ERROR_CODES`. No internal helper, registry or manager
private field is exported.
