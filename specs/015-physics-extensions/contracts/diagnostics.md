# Physics Diagnostics Contract

`PhysicsManager.diagnostics` returns a frozen snapshot with `state`, `bodyCount`, `lastDelta`, `stepCount`, `observationCount`, `eventCount`, `lastOperation`, and `lastFailure`.

- Counts are cumulative for the manager lifetime and bounded in shape (single latest operation/failure).
- Reads are observational and cached until an observable change.
- Diagnostics remain readable after disposal; mutations reject with `MANAGER_DISPOSED`.
- Diagnostics are exposed only through physics surfaces, never `engine.info`.
