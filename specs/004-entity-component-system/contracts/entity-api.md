# Entity API Contract

The entity API is the public surface game code uses to create game objects, attach developer
components and query by composition. It defines no component types, game behaviors or
rendering backend references.

## Exported surface

| Export | Kind | Purpose |
|---|---|---|
| `Entity` | Class | Opaque identity holder with read-only component access |
| `EntityManager` | Class | Registry, component operations, queries and lifecycle owner |
| `EntityState` | Frozen enum | `LIVE`, `DESTROYED` |
| `EntityManagerState` | Frozen enum | `DETACHED`, `ACTIVE`, `SUSPENDED`, `DISPOSED` |
| `EntityDiagnostics` | Class | Read-only snapshot builder; normally accessed through `manager.diagnostics` |
| `EntityError` | Error class | Entity-specific failure carrying the `EngineError` shape |
| `ENTITY_ERROR_CODES` | Frozen enum | Stable error codes for programmatic handling |

All getters are read-only. Arrays and snapshots exposed by the API are frozen. The scene
module's `ManagerState` export remains unchanged; entity manager state is exported under
the distinct name `EntityManagerState`.

## `Entity`

| Member | Signature | Behavior |
|---|---|---|
| Constructor | `new Entity(id, owner)` | Internal constructor used by `EntityManager`; stores an immutable identity and owning manager with an empty component map |
| Identity | `entity.id` | Immutable, manager-scoped identity string such as `e1` |
| State | `entity.state` | Current `EntityState`, changed only by the owning manager |
| Component names | `entity.componentNames` | Frozen array of attached names in attachment order; empty when destroyed |
| Read component | `entity.getComponent(name)` | Returns the value for a live entity's attached component; rejects `UNKNOWN_COMPONENT` when absent |

Game code obtains entities from `manager.createEntity()` or `manager.getEntity(id)`.
Entities are not subclassed and expose no public mutator. Component values remain owned by
the developer and may be mutable objects; the entity's component map is never exposed.

## `EntityManager`

| Member | Signature | Behavior |
|---|---|---|
| Constructor | `new EntityManager(options = {})` | Starts `DETACHED` with an empty registry, fresh identity counter and no diagnostics records. `options` is reserved; no platform access is performed. |
| Create | `manager.createEntity()` | Creates a `LIVE` entity with a fresh never-reused identity; returns the `Entity`. Rejects `MANAGER_DISPOSED` and `REENTRANT_RELEASE`. |
| Entity identities | `manager.entityIds` | Frozen array of live identities in creation order |
| Get entity | `manager.getEntity(target)` | Resolves an identity string or `Entity` reference; returns the live `Entity`. Rejects invalid, unknown, destroyed and foreign targets. |
| Has entity | `manager.hasEntity(target)` | Returns `true` only for a live entity owned by this manager; never throws and never records an operation. |
| Attach component | `manager.attachComponent(target, name, value)` | Validates then attaches or atomically replaces one named component; returns `this`. Releases the previous value when replacing. |
| Read component | `manager.getComponent(target, name)` | Returns the component value. Rejects `UNKNOWN_COMPONENT` when absent; successful reads are not recorded. |
| Remove component | `manager.removeComponent(target, name)` | Removes one attached component and releases it exactly once; returns `this`. |
| Query | `manager.query(requiredNames)` | Returns a frozen array of live entity identities holding every required component, in creation order. |
| Destroy entity | `manager.destroyEntity(target)` | Removes the entity from the live registry, marks it `DESTROYED` and releases every component once; returns `this`. |
| State | `manager.state` | Current `EntityManagerState` |
| Attach | `manager.attach()` | `DETACHED` → `ACTIVE`; idempotent while the engine is `CREATED`; does not change entities |
| Suspend | `manager.suspend()` | `ACTIVE` → `SUSPENDED`; every entity remains `LIVE` |
| Resume | `manager.resume()` | `SUSPENDED` → `ACTIVE`; no entity notification or state change |
| Dispose | `manager.dispose()` | Terminal; destroys every live entity exactly once, clears the registry and returns `this` |
| Diagnostics | `manager.diagnostics` | Frozen `EntityDiagnosticsSnapshot`; observational only |

`target` may be an identity string or an `Entity` instance. `Entity` references from another
manager reject with `FOREIGN_ENTITY`, preventing an operation on an entity owned elsewhere.

## Component rules

1. Validate the manager state and release guard.
2. Validate the component name: a trimmed, non-empty string.
3. Validate the value: a non-null object; arrays and class instances are allowed.
4. Resolve the target entity; reject invalid, foreign, destroyed or unknown targets.
5. For attachment, install the new value in one map write, then release the old value if the
   name was already present.
6. For removal, delete the value before invoking its release callback.
7. Record the successful operation with its target and name.

A rejected validation leaves the entity, registry and component map exactly as they were.
A release callback failure is contained and recorded; it does not roll back a successful
attachment or removal.

## Query rules

- `requiredNames` must be a non-empty array of valid component names; duplicate entries are
  normalized to a set.
- An empty result is a successful frozen empty array.
- Results contain only live entities owned by the manager and only identities satisfying
  every requirement.
- Order is creation order and is stable across repeated calls while composition is
  unchanged.
- Results are snapshots: later attachments, removals and destruction affect only later
  queries.
- Query does not expose entity objects, component values or internal maps.

## Lifecycle rules

- Pausing, resuming and stopping the engine change only `manager.state`; no entity is
  created, destroyed or modified.
- Entity operations remain available while the manager is `SUSPENDED`; only `DISPOSED` is
  terminal.
- Disposing the manager destroys every live entity once, releases every component once,
  clears all live identities and makes later mutating operations reject.
- A fresh manager after disposal starts empty with a fresh identity counter.

## Ownership and isolation

- The engine owns at most one manager, attached by `engine.attachEntities(manager)`.
- A manager owns every live entity it creates and is the only mutation authority.
- Destroying one entity never touches another entity or its components.
- No API member exposes a mutable registry, component map, listener list or mutable snapshot.
