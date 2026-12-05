# Extended Renderables Contract

## Fields

All renderable types accept optional `opacity`, `scaleX`, `scaleY`, and `rotation`. Defaults are `1`, `1`, `1`, and `0` respectively. Snapshots always expose these fields when present in the extended manager.

- `opacity`: finite in `[0,1]`; applied as backend alpha.
- `scaleX`, `scaleY`: finite > 0; multiply rendered dimensions.
- `rotation`: finite radians; rotation applied around the renderable's documented origin.

## SPRITE

`SPRITE` requires `source`, `frameX`, `frameY`, `frameWidth`, `frameHeight`, `width`, and `height`. `source` follows the 010 `ImageSource` union. Frame origin must be finite >= 0; frame size finite > 0. Frame coordinates describe a source sub-rectangle in source-image units and are forwarded to the backend draw command.

## Ordering and eligibility

Unchanged from 010: sort by `layer`, `zIndex`, stable registration order; eligibility is live + visible + drawable; no viewport culling. A valid but unresolved sprite source is skipped and counted in `skippedLastFrame`.

## Patch semantics

Extended fields are mutable for applicable types; identity fields remain immutable; unknown fields reject atomically. Successful patches return a fresh frozen snapshot.
