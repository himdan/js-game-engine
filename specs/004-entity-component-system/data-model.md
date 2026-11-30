# Data Model: Entity and Component System

This feature has no persistent storage. All entities below are in-memory runtime concepts
derived from the feature specification, its clarifications and the decisions in
[`research.md`](./research.md).

## Entity

| Field | Type | Required | Default | Validation / behavior |
|---|---|---|---|---|
| `id` | String (`e<counter>`) | Derived | Assigned at creation | Manager-scoped, immutable and never reused after destruction |
| `state` | `LIVE` \| `DESTROYED` | Derived | `LIVE` | Changed only by the owning `EntityManager`; exposed read-only |
| `_components` | `Map<name, value>` | Derived | Empty map | Internal; at most one value per trimmed, case-sensitive name |
| `owner` | `EntityManager` \| `null` | Derived | Owning manager | Set at creation and never transferred |

An entity is an opaque container. It exposes only `id`, `state`, `componentNames`,
`hasComponent(name)` and `getComponent(name)`. All mutations go through the owner so
validation, release callbacks and diagnostics cannot be bypassed. Destroyed entities remain
`DESTROYED`; they are never returned by `entityIds` or queries.

### Entity state transitions

| From | Allowed to | Trigger | Notes |
|---|---|---|---|
| (none) | `LIVE` | `manager.createEntity()` | Assigned a fresh identity and inserted into registry |
| `LIVE` | `DESTROYED` | `manager.destroyEntity()` or manager disposal | Components released exactly once |
| `DESTROYED` | None | — | All later operations targeting it reject `ENTITY_DESTROYED` |

Engine pause, resume and stop do not change entity state. Only destruction and manager
disposal are release paths.

## EntityManager

| Field | Type | Description |
|---|---|---|
| `state` | `DETACHED` \| `ACTIVE` \| `SUSPENDED` \| `DISPOSED` | Lifecycle state; exposed read-only |
| `_registry` | Ordered `Map<id, Entity>` | Live entities in creation order |
| `_destroyedIds` | `Set<string>` | Retired identities retained only to report `ENTITY_DESTROYED` |
| `_nextId` | Monotonic count | Source of never-reused identities |
| `_operationSequence` | Monotonic count | Increments once per recorded operation attempt |
| `_lastOperation` | Operation record \| `null` | Most recent operation attempt, including rejections |
| `_lastReleaseFailure` | Release failure record \| `null` | Most recent contained callback failure |
| `_releasing` | Boolean | Guard rejecting mutations from inside release callbacks |
| `_diagnosticsCache` | Frozen snapshot \| `null` | Cached observational snapshot, invalidated on observable change |

The manager owns creation, destruction, component operations, queries and lifecycle. It
does not read a clock, receive frame timing or import any other engine subsystem.

### Manager state transitions

| From | Allowed to | Trigger | Notes |
|---|---|---|---|
| `DETACHED` | `ACTIVE` | `attach()` | Engine initialization; entities are unaffected |
| `ACTIVE` | `SUSPENDED` | `suspend()` | Engine pause or stop; every entity stays `LIVE` |
| `SUSPENDED` | `ACTIVE` | `resume()` | Engine start or resume; no entity notification |
| `DETACHED` \| `ACTIVE` \| `SUSPENDED` | `DISPOSED` | `dispose()` | Terminal; destroys every entity exactly once |
| `DISPOSED` | None | — | All later mutating operations reject `MANAGER_DISPOSED` |

`attach()` is idempotent while the engine is still `CREATED`, allowing a failed
initialization to be retried. Invalid lifecycle transitions reject with
`INVALID_TRANSITION` and leave state unchanged.

## Component

| Field | Type | Description |
|---|---|---|
| `name` | Non-empty string | Trimmed on use; case-sensitive; one value per entity |
| `value` | Non-null object | Developer-supplied opaque data; arrays and class instances allowed |
| `releaseContext` | Frozen release context | Built per release with `entityId`, `componentName` and `reason` |

A component value may expose `release(context)` or `dispose(context)`. If `release` is a
function it is preferred; otherwise `dispose` is used when present. The manager calls the
first available callback exactly once after removing the value from the entity. A callback
failure is contained and recorded as a release failure.

## Release reasons

| Reason | Trigger |
|---|---|
| `replace` | A new value is attached under an existing name |
| `remove` | `removeComponent` targets an existing name |
| `destroy` | The owning entity is destroyed |
| `dispose` | The owning manager is disposed |

## Operation record

| Field | Type | Description |
|---|---|---|
| `sequence` | Monotonic count | Increments once per attempted operation |
| `operation` | String | `create`, `attach`, `get`, `remove`, `destroy`, `query`, `dispose` or a lifecycle token |
| `entityId` | String \| `null` | Target identity when applicable |
| `componentName` | String \| `null` | Target component name when applicable |
| `outcome` | `success` \| `rejected` | Result of the attempt |
| `code` | String \| `null` | Entity error code on rejection; `null` on success |
| `phase` | String \| `null` | Failing phase on rejection; `null` on success |
| `field` | String \| `null` | Offending field such as `componentName`, `value` or `target` |

Only the latest operation is retained. Rejected operations record the same code, phase and
field reported to the caller. Diagnostics reads and getters do not create records. A
contained release failure does not change a successful operation's outcome.

## Release failure record

| Field | Type | Description |
|---|---|---|
| `code` | String | Always `RELEASE_FAILED` |
| `message` | Human-readable string | Message from the original callback failure |
| `phase` | String | `release` |
| `entityId` | String | Entity whose component failed to release |
| `componentName` | String | Component whose callback failed |
| `notification` | `release` \| `dispose` | Callback that threw |

Only the latest release failure is retained. Callback failures never escape manager
operations and never prevent remaining components from being released.

## Diagnostics snapshot

| Field | Type | Description |
|---|---|---|
| `state` | Manager state | `DISPOSED` makes disposal observable |
| `entityCount` | Integer | Number of live entities |
| `entityIds` | Frozen `string[]` | Live identities in creation order; empty after disposal |
| `componentCount` | Integer | Total components attached to live entities; zero after disposal |
| `lastOperation` | Frozen operation record \| `null` | Latest attempted operation |
| `lastReleaseFailure` | Frozen release failure record \| `null` | Latest contained release failure |

The snapshot, its arrays and its nested records are frozen. A getter may return a cached
object until the next observable change; consumers must not rely on object identity across
changes. Diagnostics live at `manager.diagnostics` and `engine.entities.diagnostics`; no
fields are added to `engine.info`.

## Query requirement

| Field | Type | Description |
|---|---|---|
| `requiredNames` | Frozen normalized string set | Trimmed, non-empty, case-sensitive component names |

A query requirement must be a non-empty array of valid names. Duplicate requirements are
normalized away. An invalid requirement rejects with `INVALID_QUERY`; no matches is a
successful empty result.

## Release context

| Field | Type | Description |
|---|---|---|
| `entityId` | String | Identity of the entity that owned the component |
| `componentName` | String | Name under which the component was attached |
| `reason` | Release reason | Why the callback is running |

The context is frozen and contains no manager or entity reference, so callbacks cannot
mutate the registry through it.

## Relationships

- One `Entity` belongs to exactly one `EntityManager` for its lifetime.
- One `EntityManager` owns one ordered registry, one identity counter and at most one cached
  diagnostics snapshot.
- One component name maps to at most one value on an entity.
- One release event maps to at most one callback invocation on the removed value.
- One query result is a frozen array of identities from the manager's live registry at query
  time.
- The engine owns at most one `EntityManager`, attached through `attachEntities()`.
- Manager disposal destroys every live entity exactly once and clears the registry.
