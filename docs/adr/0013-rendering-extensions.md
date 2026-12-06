# ADR 0013: Rendering Extensions

## Status

Accepted

## Context

010 established a deterministic, backend-agnostic rendering subsystem with RECTANGLE, CIRCLE, IMAGE, and TEXT primitives. Practical 2D scenes also need opacity, non-uniform scale, rotation, and sprite-sheet frame selection. These capabilities must remain additive and preserve 010 contracts.

## Decision

- Extend all renderables with additive `opacity` (default 1, [0,1]), `scaleX`/`scaleY` (default 1, >0), and `rotation` (default 0, finite radians).
- Add `RenderableType.SPRITE` with `source`, `frameX`, `frameY`, `frameWidth`, `frameHeight` plus destination width/height. Sprite sources use the 010 `ImageSource` union and unresolved valid sources are skipped/counted, not rejected.
- Apply extended fields in draw commands and `Canvas2DRenderer` via per-command canvas state (`globalAlpha`, rotate around renderable position), restoring state deterministically.
- Keep validation atomic, snapshots frozen, `engine.info` unchanged, and no runtime dependencies.

## Consequences

- Existing 010 renderables gain stable default extended fields; snapshots/commands are additive supersets.
- Sprite support is minimal and compatible with existing asset/source resolution rules.
- World projection remains owned by the 006 camera formula; transforms are applied in draw space as documented.
