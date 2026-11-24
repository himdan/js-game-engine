# Error Contract: Input System

## Error shape

All failures throw `InputError`, which extends the existing engine error shape:

| Field | Type | Description |
|---|---|---|
| `code` | String | Stable machine-readable code from the table below |
| `message` | String | Human-readable explanation; wording is not contractual |
| `phase` | String | Operation that failed, such as `bindings`, `attach` or `lifecycle` |
| `field` | String (optional) | Offending action name, control identity or structure path |

Consumers MUST branch on `code`, never on message text.

## Codes

| Code | Meaning |
|---|---|
| `INVALID_BINDING` | Binding structure, action name or control list is missing or malformed |
| `UNSUPPORTED_CONTROL` | A control identity is not in the supported vocabulary |
| `CONFLICTING_BINDING` | One control is assigned to two different actions |
| `MISSING_KEYBOARD_CONTROL` | A keyboard-only action has no keyboard control |
| `CAPABILITY_UNAVAILABLE` | A required platform facility is missing at attach time |
| `INVALID_TRANSITION` | Operation is not allowed in the current lifecycle state |
| `INPUT_DISPOSED` | Operation attempted after disposal |

## Behavior rules

- Binding validation reports every offending entry in one validation pass; diagnostics
  expose code, message and field for each.
- Conflicting-binding errors name both affected actions.
- Capability errors name the missing facility in `field`.
- Import failures leave the active binding set unchanged.
- Operations after disposal always use `INPUT_DISPOSED`, including `attach()`, `resume()`,
  `setBindings()` and `beginCycle()`.
- Invalid lifecycle transitions use `INVALID_TRANSITION` and do not change state.
