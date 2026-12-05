# Data Model: Asset Loaders

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## LoaderKind (frozen)

`image`, `audio-descriptor`, `json`.

## Adapter registration

| Field | Type | Rule |
|---|---|---|
| `kind` | `LoaderKind` | Required, one of the three values |
| `capabilities` | frozen string[] | Non-empty list of injected capability names |
| `load` | function | Called with `{ key, source, capabilities }`; returns opaque payload |

Adapters are manager-scoped; re-registering a kind replaces the adapter only when no loads are in flight.

## CacheEntry (internal)

| Field | Type | Rule |
|---|---|---|
| `key` | string | Trimmed non-empty identity |
| `kind` | `LoaderKind` | Loader kind |
| `handle` | 007 opaque handle | Reused on duplicate requests |
| `state` | 007 state | `IDLE`, `LOADING`, `LOADED`, `FAILED`, `UNLOADED` |
| `inFlight` | boolean | True until resolution |
| `dependencies` | frozen string[] | Resolved ordered keys |

Unload removes the entry; ids/handles are never reused for a different key within a manager.

## ProgressSnapshot (frozen)

| Field | Type | Description |
|---|---|---|
| `queued` | integer >= 0 | Keys awaiting dependency resolution |
| `inFlight` | integer >= 0 | Active capability operations |
| `loaded` | integer >= 0 | Successfully loaded keys |
| `failed` | integer >= 0 | Failed keys |
| `items` | frozen array | Ordered `{ key, kind, state }` records by registration order |

No wall-clock or percentage fields.

## DependencyGraph (internal)

Key → frozen array of dependency keys. Resolution is topological with registration-order tie-break. Cycles and missing keys reject atomically before any load.

## ASSET_ERROR_CODES (frozen)

`INVALID_KEY`, `INVALID_ADAPTER`, `NO_LOADER`, `CAPABILITY_UNAVAILABLE`, `LOAD_FAILED`, `PARSE_FAILED`, `DEPENDENCY_CYCLE`, `MISSING_DEPENDENCY`, `DUPLICATE_ADAPTER`, `INVALID_STATE`, `MANAGER_DISPOSED`, `FOREIGN_MANAGER`.

## AssetDiagnosticsSnapshot (frozen)

`state`, `adapterKinds`, `cacheSize`, `progressSummary`, `lastOperation`, `lastFailure`. Reads are observational and cached until observable change; diagnostics survive disposal.
