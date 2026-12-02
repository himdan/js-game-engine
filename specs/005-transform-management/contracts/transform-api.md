# Transform API Contract

The transform API is the public surface game code uses to register spatial state for entities,
build parent/child hierarchies and read deterministic world placement. It defines no rendering,
physics, animation, input or scene behavior and exposes no matrix in this increment.

## Exported surface

| Export | Kind | Purpose |
|---|---|---|
| `Transform` | Class | Opaque identity holder with read-only entity identity and state |
| `TransformManager` | Class | Registry, hierarchy owner, world resolver, lifecycle owner and diagnostics publisher |
| `TransformState` | Frozen enum | `LIVE`, `DESTROYED` |
| `TransformManagerState` | Frozen enum | `DETACHED`, `ACTIVE`, `SUSPENDED`, `DISPOSED` |
| `TransformDiagnostics` | Class | Read-only snapshot builder; normally accessed through `manager.diagnostics` |
| `TransformError` | Error class | Transform-specific failure carrying the `EngineError` shape |
| `TRANSFORM_ERROR_CODES` | Frozen enum | Stable error codes for programmatic handling |

All getters are read-only. Arrays, nested records and local/world snapshots exposed by the API
are frozen. A transform's identity is the source entity identity string, so `transform.id`,
`transform.entityId`, `manager.transformIds`, relationship IDs and operation record IDs all use
the same stable string (for example, `e1`).

## `Transform`

| Member | Signature | Behavior |
|---|---|---|
| Constructor | `new Transform(entityId, owner)` | Internal constructor used by `TransformManager`; stores an immutable identity and owning manager |
| Identity | `transform.id` | Immutable, manager-scoped identity equal to the source entity identity |
| Entity identity | `transform.entityId` | Read-only alias of `id`; never changes after registration |
| State | `transform.state` | Current `TransformState`, changed only by the owning manager or entity destruction observer |

Game code obtains transforms from `manager.register(entity)`, `manager.getParent(target)` or
`manager.getChildren(target)`. Transforms are not subclassed and expose no public mutator;
position, rotation and scale are read and written only through the owning manager.

## `TransformManager`

| Member | Signature | Behavior |
|---|---|---|
| Constructor | `new TransformManager(options = {})` | Starts `DETACHED` with an empty registry and no diagnostics records. `options` is reserved; no platform access is performed. |
| Register | `manager.register(entity)` | Registers one `LIVE` transform for an entity identity string or entity-like object with an immutable `id`; returns the `Transform`. Rejects `MANAGER_DISPOSED`, `INVALID_ENTITY`, `DUPLICATE_TRANSFORM` and `FOREIGN_TRANSFORM`. |
| Local read | `manager.getLocal(target)` | Returns the frozen local snapshot; does not record a successful read. |
| Set position | `manager.setPosition(target, x, y)` | Validates finite coordinates, writes both coordinates in one step and returns `this`. |
| Set rotation | `manager.setRotation(target, radians)` | Validates a finite radian value and returns `this`. |
| Set scale | `manager.setScale(target, value)` | Validates one finite non-zero uniform scalar and returns `this`; negative values preserve reflection. |
| Set parent | `manager.setParent(target, parentTarget \| null)` | Sets or replaces one parent link; `null` detaches. Local values are never rewritten. Returns `this`. |
| Clear parent | `manager.clearParent(target)` | Equivalent to `setParent(target, null)`; returns `this`. |
| Get parent | `manager.getParent(target)` | Returns the parent `Transform` or `null`; does not record a successful read. |
| Get children | `manager.getChildren(target)` | Returns a frozen array of child `Transform`s in registration order; does not record a successful read. |
| World read | `manager.getWorld(target)` | Resolves the full ancestor chain and returns a frozen world snapshot; records the successful operation. |
| Has transform | `manager.hasTransform(target)` | Returns `true` only for a live transform owned by this manager; never throws and never records an operation. |
| Transform identities | `manager.transformIds` | Frozen array of live transform identities in registration order; empty after disposal. |
| State | `manager.state` | Current `TransformManagerState`. |
| Attach | `manager.attach()` | `DETACHED` → `ACTIVE`; idempotent while already `ACTIVE` or `SUSPENDED`; does not change transforms. |
| Suspend | `manager.suspend()` | `ACTIVE` → `SUSPENDED`; idempotent while already `SUSPENDED`; no transform is altered. |
| Resume | `manager.resume()` | `SUSPENDED` → `ACTIVE`; idempotent while already `ACTIVE`; no transform is altered. |
| Dispose | `manager.dispose()` | Terminal; marks every record `DESTROYED`, clears all records and parent links, sets state to `DISPOSED` and returns `this`. Later calls are no-ops. |
| Diagnostics | `manager.diagnostics` | Frozen `TransformDiagnosticsSnapshot`; observational only. |
| Entity destroyed hook | `manager.onEntityDestroyed(entityId)` | Optional observer hook; marks the transform `DESTROYED` and detaches its direct children. Unknown identities are ignored. |
| Entity manager disposed hook | `manager.onEntityManagerDisposed()` | Optional observer hook; unlinks the observer without disposing this manager or changing spatial data. |

For every method except `register`, `target` is an entity identity string or a `Transform`
instance owned by this manager. `register` accepts an entity identity string or an object with an
immutable `id`, such as an `Entity` from feature 004. A `Transform` reference from another
manager rejects with `FOREIGN_TRANSFORM`, preventing an operation on state owned elsewhere.

## Transform value rules

| Field | Type | Default | Validation |
|---|---|---|---|
| `position.x` | Finite number | `0` | Must be finite for `setPosition` |
| `position.y` | Finite number | `0` | Must be finite for `setPosition` |
| `rotation` | Finite number in radians | `0` | Must be finite for `setRotation` |
| `scale` | Finite non-zero uniform scalar | `1` | Must be finite and non-zero for `setScale` |

1. Validate manager state: all public operations other than `state` and `diagnostics` reject
   `MANAGER_DISPOSED` after disposal.
2. Validate argument shape and values before any write; field errors name `x`, `y`, `rotation`
   or `scale` as specified in [`errors.md`](./errors.md).
3. Resolve `target`, then resolve `parentTarget` for parent operations.
4. Apply one field write or one parent-link write atomically.
5. Record successful setters, parent changes, `getWorld`, internal destroy notifications and
   lifecycle changes; successful `getLocal`, `getParent`, `getChildren`, `hasTransform`, `state`,
   `transformIds` and `diagnostics` reads are not recorded.
6. A rejected operation throws `TransformError` and leaves every local value, parent link and
   registry entry exactly as it was.

The default local snapshot is
`{ position: { x: 0, y: 0 }, rotation: 0, scale: 1 }`. One parent link per transform is allowed;
children may be numerous and are always ordered by registration, not by the order in which
parent links were assigned.

## Snapshot rules

- Local and world reads return a new frozen object with exactly `position`, `rotation` and
  `scale`; `position` is a frozen nested object with exactly `x` and `y`.
- Rotation is radians and is never normalized or converted.
- Scale is one number applied uniformly to both axes; there is no matrix, quaternion, vector
  object or live binding in the returned snapshot.
- A snapshot is independent of later mutations: changing, reparenting, destroying or disposing
  a transform never changes a snapshot already returned to a caller.
- Repeated reads over unchanged data produce equivalent snapshots in the same field order.

## Lifecycle rules

- `attach`, `suspend`, `resume` and `dispose` change only manager state; live transforms keep
  their identities, local values and parent links.
- Transform operations remain accepted while the manager is `DETACHED`, `ACTIVE` or `SUSPENDED`;
  only `DISPOSED` is terminal. This makes pause, resume and stop behaviorally neutral.
- `dispose()` marks every transform `DESTROYED`, clears every record and parent link, and
  records one final `dispose` operation. Diagnostics remain readable afterwards.
- A fresh manager created after disposal starts empty with no records and accepts new
  registrations; no identity or counter is shared with the disposed manager.
- `onEntityDestroyed(entityId)` and `onEntityManagerDisposed()` are observer hooks used by the
  entity side. They never throw for unknown identities and never dispose this manager directly.

## Ownership and isolation

- A manager owns every transform it registers and is the only mutation authority for local
  values and parent links.
- A transform belongs to exactly one manager; cross-manager parent links and cross-manager
  targets are rejected.
- Destroying a parent detaches its direct children to root status without deleting them or
  changing their local values.
- No API member exposes a mutable registry, parent map, child list, listener list or mutable
  snapshot.
