# Data Model: Rendering Extensions

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## Extended Renderable Fields (additive to 010)

| Field | Type | Default | Rule |
|---|---|---|---|
| `opacity` | finite number | `1` | In `[0,1]`; mutable; null rejected |
| `scaleX` | finite number | `1` | > 0; mutable |
| `scaleY` | finite number | `1` | > 0; mutable |
| `rotation` | finite number (radians) | `0` | Any finite value; mutable |

## RenderableType addition

| Value | Required fields |
|---|---|
| `SPRITE` | `source`, `frameX`, `frameY`, `frameWidth`, `frameHeight`, plus common placement (`x`, `y`) and width/height |

Sprite frame fields:

| Field | Type | Rule |
|---|---|---|
| `frameX` | finite number | >= 0 |
| `frameY` | finite number | >= 0 |
| `frameWidth` | finite number | > 0 |
| `frameHeight` | finite number | > 0 |

`source` follows the 010 `ImageSource` union (owned asset handle, positive integer asset id, or trimmed non-empty asset name). Unresolved sources skip at draw time with 010 `skippedLastFrame` diagnostics.

## RenderableSnapshot (extended)

For types supporting transforms, snapshot fields append, in documented order after 010 fields: `opacity`, `scaleX`, `scaleY`, `rotation`.

For `SPRITE`, type-specific fields are: `width`, `height`, `source`, `frameX`, `frameY`, `frameWidth`, `frameHeight`, then the extended visual fields. Earlier snapshots never change after an update.

## RenderCommand (extended, frozen)

Common extended command fields: `opacity`, `scaleX`, `scaleY`, `rotation`.

`SPRITE` command kind `sprite` adds `source`, `frameX`, `frameY`, `frameWidth`, `frameHeight`. For WORLD commands, position uses the 006 projection; dimensions scale with zoom; extended renderable transforms are applied as documented in contracts.

## Validation Rules

- Unknown fields reject atomically; `id`, `name`, `owner`, `type` remain immutable.
- Invalid extended values reject with stable `RenderError` fields named after the invalid field.
- Zero or negative sprite frame dimensions reject atomically.
- Apply 010 rules unchanged for ordering, eligibility, names, target shapes, and diagnostics.
