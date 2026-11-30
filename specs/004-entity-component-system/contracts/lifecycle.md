# Lifecycle Contract: Entity and Component System

## Entity lifecycle

| State | Meaning | Entry trigger | Exit trigger |
|---|---|---|---|
| `LIVE` | Entity belongs to the manager and is visible to queries | `manager.createEntity()` | `manager.destroyEntity()` or `manager.dispose()` |
| `DESTROYED` | Entity is terminal and no longer live | Successful destruction | None |

Only the owning manager can change entity state. Pause, resume and stop never change it.

### Destruction sequence

1. Reject `MANAGER_DISPOSED`, `REENTRANT_RELEASE` and invalid or already destroyed targets
   without changing state.
2. Remove the entity from `_registry` so it immediately disappears from `entityIds` and
   future queries.
3. Mark the entity `DESTROYED` before any callback runs.
4. For each attached component in attachment order, delete it from the component map and
   invoke its optional release callback once with reason `destroy`.
5. Contain any callback failure, record the latest release failure and continue with the
   remaining components.
6. Record the successful `destroy` operation and return `this`.

A second destruction attempt rejects with `ENTITY_DESTROYED`. Other entities are untouched.

## Component lifecycle

| Transition | Trigger | Release reason |
|---|---|---|
| none → attached | `attachComponent` on an absent name | None |
| attached → replaced | `attachComponent` on an existing name | `replace` |
| attached → absent | `removeComponent` | `remove` |
| attached → absent | Entity destruction | `destroy` |
| attached → absent | Manager disposal | `dispose` |

Replacement installs the new value before releasing the old one. Removal and bulk teardown
delete the value before the callback runs. A component is released at most once per removal
event because it is no longer present in the component map afterward.

## Release callback contract

| Member | Behavior |
|---|---|
| Detection | `release` is used when it is a function; otherwise `dispose` is used when it is a function; otherwise no callback runs |
| Invocation | `callback.call(value, frozenContext)` exactly once |
| Context | Frozen `{ entityId, componentName, reason }`; no manager or entity reference |
| Failure | Contained as `RELEASE_FAILED` in diagnostics; remaining releases continue |
| Reentrancy | Mutating manager operations from a callback reject with `REENTRANT_RELEASE` |

A callback sees the component as already absent and the entity as `DESTROYED` for destruction
or disposal reasons. Read-only getters and diagnostics remain available during callbacks.

## Manager lifecycle

| From | Allowed to | Trigger | Entity effect |
|---|---|---|---|
| `DETACHED` | `ACTIVE` | `attach()` | None |
| `ACTIVE` | `SUSPENDED` | `suspend()` | None; all entities remain `LIVE` |
| `SUSPENDED` | `ACTIVE` | `resume()` | None |
| `DETACHED` \| `ACTIVE` \| `SUSPENDED` | `DISPOSED` | `dispose()` | Every live entity destroyed exactly once |
| `DISPOSED` | None | — | All later mutating operations reject |

`attach()` is idempotent while the engine is still `CREATED`. All other invalid transitions
reject with `INVALID_TRANSITION` and leave state unchanged. Suspending a manager does not
block component operations because entities are not frame-driven in this increment.

### Manager disposal sequence

1. Reject a second `dispose()` with `MANAGER_DISPOSED`.
2. Destroy live entities in creation order using the normal destruction sequence with reason
   `dispose` for component releases.
3. Clear `_registry` and retain destroyed identities only for rejection of later operations.
4. Set state to `DISPOSED` and record the `dispose` operation.
5. Keep diagnostics readable; counts become zero and disposal remains observable.

A newly created manager after disposal starts `DETACHED`, empty and with a fresh counter.

## Engine lifecycle mapping

| Engine operation | Entity manager operation | Entity effect |
|---|---|---|
| `initialize()` | `attach()` | None |
| `start()` | `resume()` when `SUSPENDED` | None |
| `pause()` | `suspend()` when `ACTIVE` | None |
| `resume()` | `resume()` when `SUSPENDED` | None |
| `stop()` | `suspend()` when `ACTIVE` | None |
| `dispose()` | `dispose()` once | Every entity destroyed and every component released once |

The engine calls manager attachment after visibility setup and before scene and input
attachment. Engine disposal disposes entities after scenes and before the renderer and input
controller. A failed engine initialization does not destroy entities.

## Invariants

- Every live entity belongs to exactly one manager and has a unique live identity.
- Every component name maps to at most one value on an entity.
- Every removed component value has exactly one release event, whether or not it has a
  callback.
- Across 100 engine pause, resume and stop cycles, entity identities and component values
  are unchanged.
- No frame timing, wall clock, renderer surface or browser API participates in these
  transitions.
