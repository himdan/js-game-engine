# Data Model: Event System

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## Enumerations

### EventManagerState (frozen)

| Value | Meaning |
|---|---|
| `DETACHED` | Created, not attached to engine lifecycle |
| `ACTIVE` | Attached and accepting publications |
| `SUSPENDED` | Attached but paused/stopped; queue retained |
| `DISPOSED` | Terminal; mutations rejected; diagnostics readable |

### EVENT_ERROR_CODES (frozen)

`INVALID_EVENT`, `INVALID_EVENT_NAME`, `INVALID_PAYLOAD`, `QUEUE_FULL`, `INVALID_TARGET`, `INVALID_STATE`, `MANAGER_DISPOSED`, `FOREIGN_MANAGER`.

## Entities

### Event record (internal, frozen on publish)

| Field | Type | Rule |
|---|---|---|
| `sequence` | positive integer | Manager-assigned, monotonic, never reused |
| `type` | string | Trimmed non-empty event name |
| `payload` | frozen object | Deep-frozen at publication; stored by reference only for opaque handles |
| `stage` | string | Engine phase marker or caller-supplied non-empty string; no wall-clock |

### EventSnapshot (frozen public read model)

Same fields as the record, with all nested payload values deeply frozen. Earlier snapshots never change. A snapshot is not a target for mutation; only `drain` removes records from the queue.

### EventQueue (internal)

Bounded FIFO of event records with `capacity` (positive finite integer), `size`, `publishedCount`, and `drainedCount`. Overflow rejects atomically.

### EventDiagnosticsSnapshot (frozen)

| Field | Type | Description |
|---|---|---|
| `state` | `EventManagerState` | Lifecycle state |
| `size` | integer >= 0 | Current queued events |
| `capacity` | positive integer | Configured bound |
| `publishedCount` | integer >= 0 | Accepted publications |
| `drainedCount` | integer >= 0 | Events removed by drain |
| `lastOperation` | frozen object or null | `{ sequence, operation, outcome, code, phase, field }` |
| `lastFailure` | frozen object or null | Same stable record shape |

## Rules

- Publication validates `type` and `payload` before any mutation; invalid input rejects atomically.
- `drain()` returns a frozen array of snapshots in ascending sequence order and empties the queue; `clear()` empties without returning records.
- Reads are observational; diagnostics are cached until an observable change.
- Disposal is idempotent; after disposal, `publish`/`drain`/`clear` reject with `MANAGER_DISPOSED`, diagnostics stay readable.
- Lifecycle events use types `engine:init`, `engine:start`, `engine:pause`, `engine:resume`, `engine:stop`, `engine:dispose` with payload `{ sequence, phase }`.
- No target ids are exposed; sequence numbers are read-only identifiers.
