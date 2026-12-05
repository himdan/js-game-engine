# Physics Event Contract

## Publication

When `engine.events` is an attached 012 EventManager, physics publishes frozen events during `step(delta)` after deterministic pair detection:

| Type | Payload |
|---|---|
| `physics:collision` | `{ pair: [idA, idB], kind: "solid", layerA, layerB }` |
| `physics:trigger` | `{ pair: [idA, idB], kind: "trigger", triggerA, triggerB }` |

Pairs are ordered by ascending body id; event sequence numbers come from 012.

## Behavior without 012

When no manager is attached, no event is created and no error is thrown; collision observations remain available.

## Failures

If the 012 queue is full or rejects publication, physics state remains unchanged and the failure is recorded in physics diagnostics (`eventCount` not incremented, `lastFailure` set). Events are informational and must not drive response.
