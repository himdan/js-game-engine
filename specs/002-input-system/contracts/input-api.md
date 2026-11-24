# Public API Contract: Input System

This is the public surface for the v1 Input System. Internal device adapters and the
event queue are not part of this contract.

## Class `InputController`

| Member | Signature | Behavior |
|---|---|---|
| Constructor | `new InputController(options)` | Stores a normalized copy of the supplied binding set; state is `DETACHED`; no listener is registered. `options.surface` supplies logical dimensions and bounds; `options.bindings` is optional plain data. |
| Attach | `controller.attach()` | Checks capabilities, registers platform listeners and moves `DETACHED` → `ACTIVE`. Rejects with `CAPABILITY_UNAVAILABLE` when a required facility is missing. |
| Suspend | `controller.suspend()` | Moves `ACTIVE` → `SUSPENDED`, removes listeners and clears all held state and edges. |
| Resume | `controller.resume()` | Moves `SUSPENDED` → `ACTIVE`, re-registers listeners and starts with a fresh baseline. |
| Dispose | `controller.dispose()` | Moves to terminal `DISPOSED`, removes listeners and clears all state. |
| Set bindings | `controller.setBindings(data)` | Validates and applies a plain-data binding set in one atomic step. |
| Export bindings | `controller.exportBindings()` | Returns a fresh plain-data copy of the active binding set. |
| Import bindings | `controller.importBindings(data)` | Validates the whole structure, then applies it atomically; leaves current bindings unchanged on failure. |
| Begin cycle | `controller.beginCycle()` | Publishes the frozen snapshot for the current cycle and clears delivered edges. |
| State | `controller.state` | Read-only lifecycle state string. |
| Snapshot | `controller.snapshot` | Read-only frozen `Input Snapshot`. |
| Diagnostics | `controller.diagnostics` | Read-only list of validation diagnostics from the last binding change. |

All operations are synchronous. Invalid operations throw `InputError` with a stable code.

## Usage sketch

```javascript
const input = new InputController({
  surface: canvasSurface,
  bindings: { actions: { jump: ['KeyW', 'button:0'] }, keyboardOnly: [] }
});
input.attach();
input.beginCycle();
if (input.snapshot.actions.jump.pressed) jump();
input.suspend();
input.resume();
input.dispose();
```

This sketch illustrates call order only; the table above defines signatures.

## Boundaries

- The controller exposes held state and edges; it never executes game behavior.
- It never accesses a renderer, scene, entity or physics object.
- It reports pointer coordinates in the surface's logical coordinate space only.
- Platform adapters are injected through `options` so tests can supply fakes.

## Error behavior

Failures use `InputError`, which carries `code`, `message`, `phase` and an optional
`field` detail. Codes are defined in [`errors.md`](./errors.md). Consumers MUST NOT use
message wording for control flow.
