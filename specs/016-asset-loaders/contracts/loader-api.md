# Asset Loader API Contract

## Additive public exports

| Export | Kind | Purpose |
|---|---|---|
| `AssetLoaderManager` | class | Adapter registry, cache, progress, dependencies |
| `LoaderKind` / `LOADER_KINDS` | frozen enum | `image`, `audio-descriptor`, `json` |
| `AssetError` | class | Stable asset error |
| `ASSET_ERROR_CODES` | frozen enum | Stable error codes |
| Progress/diagnostics types | frozen helpers | Documented in `data-model.md` |

Existing 007 exports remain unchanged.

## AssetLoaderManager

| Member | Signature | Behavior |
|---|---|---|
| Register adapter | `manager.registerAdapter(kind, adapter)` | Validates kind/capabilities; atomic replace when idle |
| Inject capabilities | `manager.setCapabilities(object)` | Replaces injected capability map |
| Load | `manager.load(key, source, kind)` | Resolves dependencies, uses adapter, returns 007 handle |
| Unload | `manager.unload(key)` | Removes cache entry, follows 007 state machine |
| Progress | `manager.progress` | Frozen `ProgressSnapshot` |
| Diagnostics | `manager.diagnostics` | Frozen diagnostics |
| Dispose | `manager.dispose()` | Terminal/idempotent; diagnostics readable |

## Rules

- Core loaders call only injected capabilities; no DOM/network references.
- Duplicate in-flight or cached keys reuse the same handle/state and cause no second capability call.
- Failed loads follow 007 `FAILED` state and record stable diagnostics.
- Dependency resolution is atomic and deterministic.
