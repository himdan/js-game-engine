# Binding Set Contract

## Plain-data shape

```json
{
  "actions": {
    "move-left": ["KeyA", "ArrowLeft"],
    "confirm": ["KeyEnter", "button:0", "touch:1"]
  },
  "keyboardOnly": ["confirm"]
}
```

- `actions` maps non-empty action names to ordered lists of control identity strings.
- `keyboardOnly` lists actions that must retain at least one keyboard control.
- No other top-level fields are accepted. Unknown fields are rejected with `INVALID_BINDING`.

## Control vocabulary

| Kind | Identity form | Example |
|---|---|---|
| Keyboard | Physical key code | `KeyA`, `ArrowLeft`, `Space` |
| Pointer | Button index | `button:0`, `button:2` |
| Touch | Platform contact identity prefixed with `touch:` | `touch:1` |

Character values, display labels and layout-dependent names are not valid identities.

## Validation rules

| Rule | Error code | Detail field |
|---|---|---|
| Top-level structure missing or wrong type | `INVALID_BINDING` | `bindings` |
| Unknown top-level field | `INVALID_BINDING` | field name |
| Missing, empty or malformed action name | `INVALID_BINDING` | action name |
| Empty control list for an action | `INVALID_BINDING` | action name |
| Unsupported control identity | `UNSUPPORTED_CONTROL` | control identity |
| One control assigned to two actions | `CONFLICTING_BINDING` | control identity; error names both actions |
| Keyboard-only action with no keyboard control | `MISSING_KEYBOARD_CONTROL` | action name |

Multiple controls for one action are allowed. Repeated identical entries within one
action are collapsed during normalization and are not errors.

## Application and import

- `setBindings()` and `importBindings()` validate the complete structure before applying
  it. A failure leaves the previous binding set unchanged.
- `exportBindings()` returns a fresh plain copy that can be passed back to
  `importBindings()` and reproduce the same active actions and controls.
- Validation diagnostics are exposed through `controller.diagnostics` and include a
  stable code, a human-readable message and the offending field.
- The engine owns no storage; games may persist the plain-data form by any means.

## Defaults

With no binding set supplied, `actions` is empty and `keyboardOnly` is empty. No
game-specific actions or controls are assumed.
