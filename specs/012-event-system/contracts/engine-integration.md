# Engine Integration Contract

## Ownership

| Member | Signature | Behavior |
|---|---|---|
| Attach | `engine.attachEvent(manager)` | Allowed once while engine is `CREATED`; rejects otherwise |
| Getter | `engine.events` | Attached manager or `null` |
| Publish | `engine.publishEvent(type, payload)` | Convenience forwarding to `engine.events` when attached; no-op when detached |

`engine.info` is unchanged and contains no event fields.

## Lifecycle mapping

| Engine transition | Event type | Payload |
|---|---|---|
| `initialize` | `engine:init` | `{ sequence, phase: "init" }` |
| `start` / `resume` | `engine:start` / `engine:resume` | `{ sequence, phase }` |
| `pause` | `engine:pause` | `{ sequence, phase: "pause" }` |
| `stop` | `engine:stop` | `{ sequence, phase: "stop" }` |
| `dispose` | `engine:dispose` | `{ sequence, phase: "dispose" }` |

Manager lifecycle mapping: initialize/attach → `attach()`, start/resume → `resume()`, pause/stop → `suspend()`, dispose → `dispose()` once before other subsystem disposal.

## Compatibility

- No manager attached: all lifecycle behavior is unchanged and no event is created.
- Rejected transitions publish no events.
- A disposed manager is tolerated silently during engine disposal; no error escapes the lifecycle.
- Snapshot reads and drains never mutate simulation or engine state.
