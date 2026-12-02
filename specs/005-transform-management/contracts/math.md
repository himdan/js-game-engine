# Math Contract: Transform Management

## Value model

Every stored local transform has exactly three values:

- `position`: `{ x, y }`, two finite numbers;
- `rotation`: one finite number in radians;
- `scale`: one finite, non-zero number applied equally to both axes.

Rotation is never normalized, converted from degrees or constrained to a range. Scale may be
negative, which preserves reflection; zero is rejected because it collapses the transform. The
local composition convention is scale, then rotation, then translation. No matrix, quaternion,
vector class or rendering transform is exposed in this increment.

## Rotation helper

For a rotation `r` in radians and a vector `{ x, y }`:

```text
rotate(r)(v) = {
  x: v.x * cos(r) - v.y * sin(r),
  y: v.x * sin(r) + v.y * cos(r)
}
```

Only `Math.cos` and `Math.sin` are used; no browser, clock, random or network source is read.

## World resolution

For a live transform with local values `L` and parent world values `P`, the world snapshot `W` is:

```text
W.position  = P.position + rotate(P.rotation)(P.scale * L.position)
W.rotation  = P.rotation + L.rotation
W.scale     = P.scale * L.scale
```

Expanded without shorthand, with `s = P.scale * L.position`:

```text
W.position.x = P.position.x + s.x * cos(P.rotation) - s.y * sin(P.rotation)
W.position.y = P.position.y + s.x * sin(P.rotation) + s.y * cos(P.rotation)
```

A root has no parent, so its world snapshot equals its local snapshot:

```text
W.position = L.position
W.rotation = L.rotation
W.scale    = L.scale
```

For a nested chain, the manager applies the formula once per edge in deterministic order from
the root ancestor down to the requested transform. The parent values used at each step are the
already resolved world values of that parent. No intermediate matrix is built, so the same chain
and the same local values always produce the same result.

Because scale is a single uniform scalar, parent and child scales commute with the rotation step
as shown; no shear or non-uniform scaling can be introduced by composition. Negative scales
propagate as sign changes in `W.scale` and are reflected by the product.

## Determinism and snapshot isolation

- Reads are pure with respect to stored data: `getWorld(target)` resolves the current hierarchy
  and records one operation, but does not cache or rewrite local values or parent links.
- Repeated world reads over unchanged values return equivalent snapshots with the same field
  order. Rejected reads do not produce a snapshot.
- A change to any ancestor is visible to every descendant on the next world read without an
  explicit update pass or frame boundary.
- Every returned snapshot is a new frozen object with frozen nested `position`. A snapshot held
  by a caller never changes when transforms, parents or manager state change later.
- Inputs are validated as finite before storage. The formula introduces no additional range
  policy or clamping in this increment; arithmetic is performed with ordinary JavaScript `Number`
  operations in the fixed root-to-child order.

## Non-goals

No inverse transform, interpolation, matrix export, camera view, collision shape, physics
integration or dependency on rendering timing is defined here. Those systems may consume the
snapshots in later increments without changing this contract.
