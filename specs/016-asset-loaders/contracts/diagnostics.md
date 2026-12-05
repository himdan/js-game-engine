# Asset Loader Diagnostics Contract

`AssetLoaderManager.diagnostics` returns a frozen snapshot with `state`, `adapterKinds`, `cacheSize`, `progressSummary`, `lastOperation`, and `lastFailure`.

- `adapterKinds` is a frozen sorted array of registered kind names.
- `progressSummary` mirrors frozen progress counts without exposing internal handles.
- `lastOperation` and `lastFailure` are frozen records `{ sequence, operation, key, outcome, code, phase, field }`.
- Reads are observational and do not trigger capability calls.
- Diagnostics remain readable after disposal; mutating methods reject with `MANAGER_DISPOSED`.
- Diagnostics are exposed only through loader/asset surfaces, never `engine.info`.
