# Data Model: Input System

This feature has no persistent storage. All entities below are in-memory runtime concepts
derived from the feature specification and its clarifications.

## Action

| Field | Type | Required | Default | Validation / behavior |
|---|---|---|---|---|
| `name` | Non-empty string | Yes | None | Reject empty, whitespace-only or malformed names with `INVALID_BINDING` |
| `controls` | Ordered list of control identities | Yes | None | Each identity must be supported; duplicates inside one action are collapsed |
| `keyboardOnly` | Boolean | No | `false` | When true, at least one bound control must be a keyboard control |
| `active` | Boolean | Derived | `false` | True when any bound control is held |
| `pressed` | Boolean | Derived | `false` | True when a press edge occurred in the current cycle |
| `released` | Boolean | Derived | `false` | True when a release edge occurred in the current cycle |

An action is active when **any** bound control is held. Multiple controls bound to one
action produce one press edge and one release edge for that action.

## Control

| Field | Type | Description |
|---|---|---|
| `kind` | `keyboard` \| `pointer` \| `touch` | Device family of the physical input source |
| `identity` | String | Stable physical identifier, independent of layout or display size |
| `held` | Boolean | Current held state maintained by the source adapter |

Supported identity forms: keyboard physical key codes (for example `KeyA`, `ArrowLeft`),
pointer button indices (for example `button:0`), and touch identifiers (for example
`touch:1`). Unknown identities are rejected with `UNSUPPORTED_CONTROL`.

## Binding Set

| Field | Type | Description |
|---|---|---|
| `actions` | Map of action name → control identity list | The canonical action-to-control mapping |
| `keyboardOnly` | List of action names | Actions that require at least one keyboard control |
| `diagnostics` | List of validation diagnostics | Errors produced during normalization or import |
| `normalized` | Boolean | True after defaults, deduplication and validation have been applied |

**Plain-data form**: `{ "actions": { ... }, "keyboardOnly": [ ... ] }`. Export produces a
fresh plain copy. Import validates the whole structure before applying it and leaves the
current binding set unchanged on any failure.

Validation rules:

| Rule | Error code |
|---|---|
| Action name missing, empty or malformed | `INVALID_BINDING` |
| Control identity not in the supported vocabulary | `UNSUPPORTED_CONTROL` |
| One control assigned to two different actions | `CONFLICTING_BINDING` |
| A keyboard-only action with no keyboard control | `MISSING_KEYBOARD_CONTROL` |
| Required structure missing or wrong type | `INVALID_BINDING` |

## Input Snapshot

| Field | Type | Description |
|---|---|---|
| `state` | Lifecycle state string | Current controller state |
| `cycleNumber` | Count | Increments once per begin-cycle call |
| `actions` | Map of action name → `{ active, pressed, released }` | Per-action held and edge flags |
| `pointer` | `{ x, y, inside }` | Position in logical surface coordinates and inside flag |
| `touches` | List of `{ id, active, x, y }` | Independently tracked touch contacts |

The snapshot is frozen on construction and stable for the entire cycle. Press and release
edges are cleared after the next begin-cycle call. Out-of-surface pointer positions are
reported with `inside: false` and are never clamped.

## Input Event

| Field | Type | Description |
|---|---|---|
| `kind` | `press` \| `release` \| `move` \| `interrupt` | Event classification |
| `control` | Control identity | Source of the event |
| `sequence` | Monotonically increasing count | Ordering key; timestamps are never used for ordering |
| `position` | Optional `{ x, y }` | Raw pointer or touch position before normalization |

## Touch Contact

| Field | Type | Description |
|---|---|---|
| `id` | String | Platform contact identity, mapped to `touch:<id>` |
| `active` | Boolean | True between begin and end/cancel |
| `phase` | `began` \| `ended` \| `cancelled` | Most recent transition |
| `position` | `{ x, y }` | Position in logical surface coordinates |

Cancelled contacts are cleared without a release edge. Ended contacts produce a release
edge when bound to an action.

## Validation Diagnostic

| Field | Type | Description |
|---|---|---|
| `code` | String | One of the binding validation error codes above |
| `message` | Human-readable string | Explanation not used for control flow |
| `field` | String | Action name, control identity or structure path that failed |

## Lifecycle State

Values: `DETACHED`, `ACTIVE`, `SUSPENDED`, `DISPOSED`.

| From | Allowed to | Notes |
|---|---|---|
| `DETACHED` | `ACTIVE`, `DISPOSED` | Attach registers listeners |
| `ACTIVE` | `SUSPENDED`, `DISPOSED` | Suspend removes listeners and clears state |
| `SUSPENDED` | `ACTIVE`, `DISPOSED` | Resume reattaches with a fresh baseline |
| `DISPOSED` | None | Terminal; all operations rejected with `INPUT_DISPOSED` |

No other transitions are allowed. While `SUSPENDED`, snapshots contain no active actions
and no edges.

## Relationships

- One `Action` references zero or more `Control` identities.
- One `Binding Set` owns all `Action` definitions and their keyboard-only declarations.
- One `InputController` owns one binding set, one input snapshot, one event queue and one
  adapter per device family.
- The engine owns at most one `InputController`, attached through `attachInput()`.
- `Input Snapshot` is derived from the binding set and buffered `Input Event` values at
  the start of each cycle.
