# Testability Contract: Input System

All timing and event inputs are injectable so tests can exercise rare sequences without
real devices or wall-clock timing.

## `FakeEventSource`

| Member | Signature | Behavior |
|---|---|---|
| Constructor | `new FakeEventSource()` | Starts with an empty ordered event log and zero listeners |
| Emit press | `emitPress(control, options?)` | Appends a press event with an auto-incrementing sequence |
| Emit release | `emitRelease(control, options?)` | Appends a release event |
| Emit move | `emitMove(position, options?)` | Appends a pointer move event |
| Emit interruption | `emitInterruption(kind, options?)` | Appends `blur`, `visibility`, `pointer-exit` or `touch-cancel` |
| Deliver | `flush()` | Delivers queued events in sequence order to registered listeners |
| Listener count | `listenerCount` | Number of currently registered listeners |
| Clear | `clear()` | Removes all buffered events without changing listeners |
| Capabilities | `capabilities` | Injectable set of available platform facilities; omitting a required facility makes `attach()` reject with `CAPABILITY_UNAVAILABLE` |

Options carry raw position data, touch identifiers and an optional explicit `sequence`
override for ordering tests. Timestamps are never used for ordering.

## `FakeInputSurface`

| Member | Signature | Behavior |
|---|---|---|
| Constructor | `new FakeInputSurface({ width, height })` | Supplies logical dimensions and bounds |
| Logical size | `width`, `height` | Configurable logical coordinate space |
| Bounds | `bounds` | Device-space bounds used for coordinate translation |
| Listener count | `listenerCount` | Number of currently registered surface listeners |

## Required deterministic scenarios

- Press, repeated signals while held, and release across several cycles.
- Press and release of one control between two cycles.
- Two controls bound to one action pressed simultaneously.
- One control bound to two actions rejected with both action names.
- Binding export and import round trip, including a failed import that preserves bindings.
- Focus loss and tab suspension clearing all held state without edges.
- Pointer exit producing a release edge for a held button with `inside: false`.
- Two simultaneous touch contacts with no cross-talk, plus a cancelled contact.
- Suspension removing listeners and resume starting with a fresh baseline.
- Disposal removing all listeners and rejecting subsequent operations.
- 10,000-cycle soak verifying edge counts, allocation stability and bounded processing time.

## Validation environment

Tests run only through the Docker Compose `engine-tests` service:

```sh
docker compose run --rm engine-tests npm test
docker compose run --rm engine-tests node --test tests/integration/input-soak.test.js
```

Host Node.js is not required.
