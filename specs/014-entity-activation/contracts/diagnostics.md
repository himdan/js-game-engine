# Entity Diagnostics Contract

`EntityManager.diagnostics` returns a frozen snapshot with `state`, `entityCount`, `activeCount`, `inactiveCount`, `lastOperation`, and `lastFailure`.

- Counts describe live entities only; destroyed/retired entities are excluded.
- `lastOperation` and `lastFailure` are frozen records `{ sequence, operation, targetId, outcome, code, phase, field }`.
- Reads are observational and cached until an observable change.
- Diagnostics are readable after manager disposal; mutations reject.
- Diagnostics are never exposed through `engine.info`.
