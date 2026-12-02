# Data Model: Transform Management

This feature has no persistent storage. All entities below are in-memory runtime concepts
derived from the feature specification, its clarifications and the decisions in
[`research.md`](./research.md).

## Local Transform Snapshot

| Field | Type | Required | Default | Validation / behavior |
|---|---|---|---|---|
| `position` | Frozen `{ x: number, y: number }` | Always | `{ x: 0, y: 0 }` | Both coordinates MUST be finite |
| `rotation` | Finite number | Always | `0` | Radians; MUST be finite |
| `scale` | Finite number | Always | `1` | Uniform scalar on both axes; MUST be finite and non-zero; negative values are allowed |

The snapshot is nested and deeply frozen. A new snapshot is built for every read, so later
mutations never change a value already returned to a caller. No matrix is exposed.

## World Transform Snapshot

| Field | Type | Description |
|---|---|---|
| `position` | Frozen `{ x: number, y: number }` | Effective position after applying all ancestors |
| `rotation` | Finite number | Sum of ancestor and local rotations in radians |
| `scale` | Finite number | Product of ancestor and local uniform scales |

A root transform's world snapshot equals its local snapshot. A nested world snapshot applies
the complete ancestor chain from root to leaf:

```text
worldPosition = parentPosition + rotate(parentRotation)(parentScale * localPosition)
worldRotation = parentRotation + localRotation
worldScale = parentScale * localScale
```

Each world read resolves the current ancestor identities and returns a new deeply frozen
snapshot. Earlier snapshots never change.

## Transform

| Field | Type | Description |
|---|---|---|
| `id` | String (`e<counter>` from the entity identity) | Immutable, manager-visible identity |
| `entityId` | String | Read-only alias of `id`; stable after registration |
| `state` | `LIVE` \| `DESTROYED` | Exposed read-only; changed only by the owning manager |
| `_local` | Internal local values | `{ position: { x, y }, rotation, scale }`; never exposed by reference |
| `_parentId` | String \| `null` | Owning manager's transform identity of the parent, or root |
| `_registrationOrder` | Monotonic integer | Source of deterministic child ordering |
| `_owner` | `TransformManager` | Internal owning manager; set at registration and never transferred |

A `Transform` is an opaque handle. Its public surface exposes only `id`, `entityId` and `state`.
All mutations and value reads go through the owning `TransformManager` so validation, hierarchy
checks and diagnostics cannot be bypassed.

### Transform state transitions

| From | Allowed to | Trigger | Notes |
|---|---|---|---|
| (none) | `LIVE` | `manager.register(entity)` | Assigned the entity identity and inserted into the registry |
| `LIVE` | `DESTROYED` | Entity destruction or manager disposal | Removed from live registry and detached from parent/children |
| `DESTROYED` | None | — | Later targeted operations reject `TRANSFORM_DESTROYED` |

Local values are not rewritten when a parent link changes. Destroying a parent detaches its
direct children but leaves their local values unchanged.

## Parent Link

| Field | Type | Description |
|---|---|---|
| `entityId` | String | Child transform identity |
| `parentId` | String \| `null` | Parent transform identity, or `null` for a root |
| `children` | Frozen `string[]` | Direct child identities in child registration order |

Each transform has at most one parent and any number of children. Links are scoped to one
manager. Setting a parent to the transform itself or to one of its descendants rejects with
`CYCLE_DETECTED` and leaves both links unchanged. Parent assignment and removal preserve local
values; the next world read reflects the new hierarchy.

## TransformManager

| Field | Type | Description |
|---|---|---|
| `state` | `DETACHED` \| `ACTIVE` \| `SUSPENDED` \| `DISPOSED` | Lifecycle state; exposed read-only |
| `_registry` | Ordered `Map<id, Transform>` | Live transforms in registration order |
| `_destroyedIds` | `Set<string>` | Retired identities retained to report `TRANSFORM_DESTROYED` |
| `_nextRegistration` | Monotonic count | Source of deterministic child ordering |
| `_operationSequence` | Monotonic count | Increments once per recorded operation attempt |
| `_lastOperation` | Operation record \| `null` | Most recent recorded attempt |
| `_lastFailure` | Failure record \| `null` | Most recent rejection |
| `_diagnosticsCache` | Frozen snapshot \| `null` | Cached observational snapshot, invalidated on observable change |
| `_entityObserver` | Hook \| `null` | Optional entity lifecycle notifications set by the engine |

The manager owns registration, local updates, hierarchy, world resolution, lifecycle and
diagnostics. It does not read a clock, receive frame timing or import any other engine
subsystem.

### Manager state transitions

| From | Allowed to | Trigger | Notes |
|---|---|---|---|
| `DETACHED` | `ACTIVE` | `attach()` | Engine initialization; transforms are unaffected |
| `ACTIVE` | `SUSPENDED` | `suspend()` | Engine pause or stop; every transform stays `LIVE` |
| `SUSPENDED` | `SUSPENDED` | `suspend()` when already suspended | Idempotent; no transform notification |
| `SUSPENDED` | `ACTIVE` | `resume()` | Engine start or resume; no transform notification |
| `ACTIVE` | `ACTIVE` | `resume()` when already active | Idempotent; no transform notification |
| `DETACHED` \| `ACTIVE` \| `SUSPENDED` | `DISPOSED` | `dispose()` | Terminal; clears every live transform exactly once |
| `DISPOSED` | None | — | Later mutating operations reject `MANAGER_DISPOSED` |

`attach()` is idempotent while the manager is already `ACTIVE` or `SUSPENDED`. Invalid
lifecycle transitions reject with `INVALID_TRANSITION` and leave state unchanged.

## Target Resolution

| Target form | Resolution |
|---|---|
| Non-empty string | Trimmed identity; live transform resolves, destroyed identity rejects `TRANSFORM_DESTROYED`, unknown identity rejects `UNKNOWN_TRANSFORM` |
| `Transform` instance | Must belong to the receiving manager; otherwise rejects `FOREIGN_TRANSFORM` |
| `Entity` instance | Must have a transform in the receiving manager; a transform owned by another manager rejects `FOREIGN_TRANSFORM` |
| Any other value | Rejects `INVALID_ENTITY` with field `target` |

Parent targets use the same rules with field `parentId`; `null` means detach. A rejected target
never changes a registry, local value or parent link.

## Operation Record

| Field | Type | Description |
|---|---|---|
| `sequence` | Monotonic count | Increments once per recorded attempt |
| `operation` | String | `register`, `setPosition`, `setRotation`, `setScale`, `setParent`, `clearParent`, `getLocal`, `getParent`, `getChildren`, `getWorld`, `destroy`, `lifecycle` or `dispose` |
| `entityId` | String \| `null` | Target identity when applicable |
| `parentId` | String \| `null` | Parent identity when applicable |
| `outcome` | `success` \| `rejected` | Result of the attempt |
| `code` | String \| `null` | Transform error code on rejection; `null` on success |
| `phase` | String \| `null` | Failing phase on rejection; `null` on success |
| `field` | String \| `null` | Offending field such as `target`, `parentId`, `x`, `y`, `rotation` or `scale` |

Successful setters, parent changes, world reads, internal destroy notifications, state-changing
lifecycle transitions and disposal record operations. Successful local, parent, children,
identity, state and diagnostics reads and idempotent lifecycle calls do not. Rejected operations
record the same code, phase and field reported to the caller.

## Failure Record

| Field | Type | Description |
|---|---|---|
| `code` | String | Stable `TRANSFORM_ERROR_CODES` member |
| `message` | Human-readable string | Error message shown to the caller |
| `phase` | String | Operation phase in which the rejection occurred |
| `field` | String | Offending field |
| `entityId` | String \| `null` | Target identity when applicable |
| `parentId` | String \| `null` | Parent identity when applicable |

Only the latest failure is retained. A failure is a rejection record, not a thrown runtime
error; callers receive a `TransformError` with the same values.

## Diagnostics Snapshot

| Field | Type | Description |
|---|---|---|
| `state` | Manager state | `DISPOSED` makes disposal observable |
| `transformCount` | Integer | Number of live transforms; zero after disposal |
| `transformIds` | Frozen `string[]` | Live identities in registration order; empty after disposal |
| `rootIds` | Frozen `string[]` | Live identities without a parent in registration order |
| `relationships` | Frozen relationship records | One record per live transform in registration order |
| `lastOperation` | Frozen operation record \| `null` | Latest recorded attempt |
| `lastFailure` | Frozen failure record \| `null` | Latest rejection |

The snapshot, arrays and nested records are deeply frozen. A getter may return a cached object
until the next observable change; consumers must not rely on object identity across changes.
Reading diagnostics never resolves world transforms and has no visible mutation side effects.
Diagnostics live at `manager.diagnostics` and `engine.transforms.diagnostics`; no fields are
added to `engine.info`.

### Relationship Entry

| Field | Type | Description |
|---|---|---|
| `entityId` | String | Identity of the described live transform |
| `parentId` | String \| `null` | Parent identity or `null` for a root |
| `children` | Frozen `string[]` | Direct child identities in registration order |

One relationship entry exists per live transform in registration order; destroyed and disposed
transforms are omitted.

## Entity Observer Hook

| Method | Trigger | Effect |
|---|---|---|
| `onEntityDestroyed(entityId)` | After an entity is removed from the entity registry | Target transform becomes `DESTROYED`; its direct children become roots with unchanged local values |
| `onEntityManagerDisposed()` | After the entity manager destroys its last entity | Unlinks the observer only; per-entity notifications have already detached and destroyed the transforms |

The hook is optional. `EntityManager` gains `attachTransformObserver(observer)`; no entity-only
behavior changes when no observer is attached. The engine wires both managers when both are
attached so observers are registered regardless of attachment order.

## Engine Integration

`Engine.attachTransforms(manager)` mirrors `attachEntities()`: it is allowed once while the
engine is `CREATED`, exposes `engine.transforms`, and is `null` before attachment. On
initialize, start, resume, pause, stop and visibility changes the engine applies the manager
lifecycle mapping without touching local values or parent links. Disposal order is scenes,
entities, transforms, renderer and input; entity notification therefore occurs before transform
disposal. `engine.info` is unchanged.

## Relationships

- One `Transform` belongs to exactly one `TransformManager` for its lifetime.
- One registered entity has at most one live transform in a transform manager.
- One transform has at most one parent and any number of ordered children.
- One parent link change rewrites no local values.
- One parent destruction detaches each direct child once.
- One transform manager owns at most one ordered registry, one diagnostics cache and one entity
  observer hook.
- One engine owns at most one transform manager, attached through `attachTransforms()`.
- Transform disposal clears all live transforms and parent links while retaining diagnostics.
