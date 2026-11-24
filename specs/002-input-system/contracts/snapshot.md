# Input Snapshot Contract

## Shape

| Field | Type | Description |
|---|---|---|
| `state` | String | Current controller lifecycle state |
| `cycleNumber` | Count | Increments once per `beginCycle()` call |
| `actions` | Map | Each action name maps to `{ active, pressed, released }` |
| `pointer` | Object | `{ x, y, inside }` in logical surface coordinates |
| `touches` | Array | `{ id, active, x, y }` for each tracked contact |

The snapshot is frozen on construction. External writes are rejected and never mutate
controller state. Within one cycle the snapshot does not change, even when new events
arrive.

## Held state

- `active` is true when at least one control bound to the action is held.
- Multiple held controls for one action still produce one active flag.
- While the controller is `SUSPENDED` or `DISPOSED`, all actions report `active: false`.

## Edges

- `pressed` is true when a press occurred since the previous cycle.
- `released` is true when a release occurred since the previous cycle.
- Each edge is delivered exactly once and cleared by the next `beginCycle()` call.
- A control pressed and released between two cycles yields both `pressed` and `released`
  in the next snapshot, in arrival order.
- Auto-repeat signals from an already-held key do not produce new press edges.
- Simultaneous presses of controls bound to one action produce one press edge.

## Pointer rules

- Coordinates are translated from raw device positions into the surface's logical
  dimensions.
- `inside` is false when the pointer is outside the surface; coordinates are reported
  as translated, not clamped.
- Leaving the surface clears held pointer buttons and emits a release edge for each
  button that was held.
- Pointer movement without a pressed button changes position only and activates no action.

## Interruption rules

| Interruption | Effect |
|---|---|
| Focus loss | Clear all held state silently; no synthesized edges |
| Tab suspension | Clear all held state silently; no synthesized edges |
| Pointer exit | Mark outside, clear held buttons, emit release edges for held buttons |
| Touch cancel | Clear only the affected contact silently; no synthesized edge |

No interruption synthesizes a press edge. Held state from before suspension or focus loss
is never restored on resume.

## Touch rules

- Contacts are tracked independently by platform identifier.
- Beginning a bound contact produces a press edge; ending it produces a release edge.
- No artificial maximum number of contacts is imposed by the core.

## Diagnostics fields

The snapshot contains only the fields listed above. Binding and error diagnostics are
exposed through `controller.diagnostics`, not through the snapshot.
