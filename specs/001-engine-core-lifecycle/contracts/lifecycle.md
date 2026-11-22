# Lifecycle Contract

## States

`CREATED`, `INITIALIZED`, `RUNNING`, `PAUSED`, `STOPPED`, `DISPOSED`.

`STOPPED` and `DISPOSED` are terminal. A stopped instance cannot be started again;
running again requires a new or reinitialized instance.

## Transition table

| From | Operation | To | Notes |
|---|---|---|---|
| CREATED | `initialize()` | INITIALIZED | Validates config and environment |
| CREATED | `dispose()` | DISPOSED | Releases no external resources |
| INITIALIZED | `start()` | RUNNING | Initializes timing; schedules one frame |
| INITIALIZED | `dispose()` | DISPOSED | Releases renderer resources |
| RUNNING | `pause()` | PAUSED | Stops updates and rendering; retains state |
| RUNNING | `stop()` | STOPPED | Cancels frame and scheduling state |
| RUNNING | `dispose()` | DISPOSED | Full cleanup |
| PAUSED | `resume()` | RUNNING | Resets timing reference |
| PAUSED | `stop()` | STOPPED | Cancels pending work |
| PAUSED | `dispose()` | DISPOSED | Full cleanup |
| STOPPED | `dispose()` | DISPOSED | Full cleanup |
| STOPPED | `start()` | STOPPED | Rejected with `INVALID_TRANSITION` |
| DISPOSED | Any operation | DISPOSED | Rejected with `DISPOSED` or `INVALID_TRANSITION` |

Any operation not listed in the table is invalid.

## Error codes

| Code | Meaning |
|---|---|
| `INVALID_CONFIG` | Configuration is missing, malformed, unsupported or unknown |
| `INITIALIZATION_FAILED` | Required browser capability or renderer setup is unavailable |
| `INVALID_TRANSITION` | Operation is not allowed in the current state |
| `RUNTIME_FAILURE` | Unrecoverable failure during an active frame |
| `DISPOSED` | Operation attempted on a disposed instance |

Errors include `code`, `message`, `phase` and optional `details`. Message wording is
not part of the contract.

## Runtime failure behavior

A failure thrown by an update or render hook during an active frame MUST be wrapped
in an `EngineError` with code `RUNTIME_FAILURE`, `phase` set to the failing phase,
and `details` preserving the original error message. The Game Loop MUST cancel any
pending frame, stop scheduling further cycles, and surface the wrapped error through
the frame callback so it is observable by tests and host error handlers.
