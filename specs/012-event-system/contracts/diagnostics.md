# Event Diagnostics Contract

`EventManager.diagnostics` returns a frozen snapshot with `state`, `size`, `capacity`, `publishedCount`, `drainedCount`, `lastOperation`, and `lastFailure`.

- `lastOperation` and `lastFailure` are frozen records `{ sequence, operation, outcome, code, phase, field }`.
- Reads are observational: repeated reads do not change queue contents, counters, or records.
- Diagnostics remain readable after `dispose()`; all other mutating methods reject.
- Diagnostics are never exposed through `engine.info`.
- Failure records are bounded to the latest operation and latest failure; no unbounded history is retained.
