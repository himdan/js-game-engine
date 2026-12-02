# Hierarchy Contract: Transform Management

## Parent and child rules

| Rule | Behavior |
|---|---|
| One parent | Each transform has at most one parent identity or `null` for root status. |
| Many children | A transform may have any number of children; direct children are ordered by registration order. |
| Registration order | The order is fixed when children are registered and does not change when a parent link is assigned, cleared or reassigned. |
| Local stability | Setting, replacing or clearing a parent never rewrites the child's stored `position`, `rotation` or `scale`. |
| World recomputation | World placement is recomputed from the current ancestor chain on the next `getWorld(target)` call; no frame update or cached matrix is involved. |
| Root status | A transform with no parent has a world snapshot equal to its local snapshot. |
| Rejection atomicity | A rejected parent operation leaves the target's parent link, every child list and every local value unchanged. |

## Assignment and detachment

`setParent(target, parentTarget)` accepts a live transform from the same manager or `null`.
`clearParent(target)` is exactly `setParent(target, null)`. Both setters return `this` and record
one successful operation with the target identity and the resulting `parentId` (`null` after a
detach).

When a parent link is replaced, the child is removed from the old parent's child list and appended
according to its original registration position in the new parent's child list. It is never
copied, cloned or given new local values. World placement changes only because the ancestor chain
changed.

Detaching a child makes it a root immediately. Its parent link becomes `null`, its local values
are unchanged, and its next world read equals its local snapshot. Its descendants remain attached
to it and see the new chain.

## Cycle rejection

A requested parent that is the target itself or any descendant of the target is rejected with
`CYCLE_DETECTED` and field `parentId`. Validation walks upward from the proposed parent through
the current parent links; encountering the target proves a cycle. Because rejection happens
before the write, the hierarchy is structurally unchanged with identical field order and frozen snapshots.

| Attempt | Parent resolution | Result |
|---|---|---|
| `setParent(e1, e1)` | Proposed parent is the target | Rejected with `CYCLE_DETECTED` |
| `setParent(e1, e2)` where `e2` descends from `e1` | Proposed parent chain reaches the target | Rejected with `CYCLE_DETECTED` |
| `setParent(e1, e3)` where `e3` is an ancestor or unrelated live transform | No cycle | Accepted; local values unchanged |
| `setParent(e1, null)` | Explicit detach | Accepted; `e1` becomes a root |
| `clearParent(e1)` | Explicit detach | Accepted; same as `setParent(e1, null)` |

Self-parenting and indirect descendant parenting are both cycle attempts; there is no separate
error code for them. The hierarchy never contains a cycle at any observable point.

## Scoping and target validity

Parent links are scoped to one `TransformManager`. A proposed parent must resolve to a live
transform owned by the same manager:

| Proposed parent | Result |
|---|---|
| Identity string registered in this manager | Accepted unless it creates a cycle |
| `Transform` owned by this manager | Accepted unless it creates a cycle |
| `Transform` owned by another manager | Rejected with `FOREIGN_TRANSFORM`, field `parentId` |
| Identity string not registered here | Rejected with `UNKNOWN_TRANSFORM`, field `parentId` |
| Identity string of a destroyed transform | Rejected with `TRANSFORM_DESTROYED`, field `parentId` |
| Wrong type or missing reference | Rejected with `INVALID_ENTITY`, field `parentId` |

The child target is resolved with the same codes using field `target`. A rejected operation is
recorded in diagnostics as `outcome: 'rejected'` with the same code, phase and field as the thrown
`TransformError`.

## Entity destruction notification

`onEntityDestroyed(entityId)` is called by the entity side when an entity is destroyed. It
changes only the affected hierarchy:

1. Resolve the entity identity to a live transform. Unknown or already destroyed identities are
   ignored without a notification record.
2. Mark that transform `DESTROYED` and remove it from the live registry, `transformIds` and any
   parent's child list.
3. Detach each direct child to root status (`parentId = null`) without changing its local
   values, deleting it or reordering the surviving children.
4. Leave grandchildren attached to their still-live parent; destruction is not recursive.
5. Record one successful `destroy` operation whose `entityId` is the destroyed identity.

A destroyed transform rejects all later public operations with `TRANSFORM_DESTROYED` while its
manager is still live. Its children remain live roots with their original registration order and
local values. `onEntityManagerDisposed()` only unlinks the observer; the engine disposes the
transform manager separately after entity disposal so records and diagnostics finish in a
deterministic order.

## Observability

`getParent(target)` returns the parent `Transform` or `null`; `getChildren(target)` returns a
frozen array of child `Transform`s in registration order. Diagnostics relationships expose the
same live hierarchy as frozen entries with exactly `entityId`, `parentId` and `children`, where
`children` is a frozen array of child entity identities in registration order. None of these
reads mutates the hierarchy.
