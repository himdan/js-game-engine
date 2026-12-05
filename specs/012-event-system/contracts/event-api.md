# Event API Contract

## Additive public exports

| Export | Kind | Purpose |
|---|---|---|
| `EventManager` | class | Bounded queue owner and public event API |
| `EventManagerState` | frozen enum | `DETACHED`, `ACTIVE`, `SUSPENDED`, `DISPOSED` |
| `EventError` | class | Stable event error |
| `EVENT_ERROR_CODES` | frozen enum | Stable error codes |

Existing exports remain unchanged. No runtime dependencies are added.

## EventManager

| Member | Signature | Behavior |
|---|---|---|
| Construct | `new EventManager({ capacity, stage })` | `capacity` positive finite integer; `stage` optional non-empty string |
| State | `manager.state` | Current `EventManagerState` |
| Publish | `manager.publish(type, payload)` | Validates, deep-freezes payload, appends, returns frozen `EventSnapshot` |
| Snapshot | `manager.snapshot()` | Frozen ordered array of queued snapshots; observational |
| Drain | `manager.drain()` | Frozen ordered array; empties the queue |
| Clear | `manager.clear()` | Empties the queue; returns `null` |
| Diagnostics | `manager.diagnostics` | Frozen observational snapshot |
| Lifecycle | `attach/suspend/resume/dispose` | Engine-driven; dispose terminal and idempotent |

## Rules

- No callbacks, promises, observers, or subscription methods exist on the manager.
- Payloads are deeply frozen at publication; later caller mutation cannot change a published event.
- `publish` returns the stored frozen snapshot; `drain`/`snapshot` return frozen arrays of the same record shape.
- Queue overflow and invalid input reject atomically with stable errors; no partial mutation occurs.
- After disposal, mutations reject with `MANAGER_DISPOSED`; diagnostics remain readable.
