# Physics Error Contract

Every physics rejection throws `PhysicsError` from `src/errors/PhysicsError.js`. It preserves the
`EngineError` shape and adds frozen `field` and `details` values. Error codes are exposed through
the frozen `PHYSICS_ERROR_CODES` enum.

## Codes

| Code | Trigger | Field |
|---|---|---|
| `INVALID_NAME` | `name` is not a string with a non-empty trimmed form | `name` |
| `INVALID_OWNER` | `owner` is missing, `null`, empty text, or an empty array/map/set/plain object | `owner` |
| `INVALID_SHAPE` | `shape` is not a supported rectangle or circle, or a width, height or radius is non-finite or not greater than zero | `shape` |
| `DUPLICATE_COLLIDER` | An active collider already uses the trimmed logical name | `name` |
| `INVALID_TARGET` | Target is neither a `Collider` handle issued by the manager nor a positive integer identity | `target` |
| `UNKNOWN_COLLIDER` | Positive integer identity has no record in this manager | `target` |
| `FOREIGN_COLLIDER` | Target `Collider` handle belongs to another manager | `target` |
| `COLLIDER_RELEASED` | Target identity was explicitly released and its identity retired | `target` |
| `COLLIDER_DESTROYED` | Target identity was destroyed by manager disposal | `target` |
| `INVALID_STEP` | `delta` is missing, non-numeric, non-finite or not greater than zero | `delta` |
| `INVALID_COLLIDER_VALUE` | `options` is not a plain object, a pose or velocity value is non-finite, or `enabled` is not boolean | `options`, `x`, `y`, `velocityX`, `velocityY` or `enabled` |
| `MANAGER_DISPOSED` | Mutating operation other than repeated `dispose()` targets a disposed manager | `state` |
| `INVALID_TRANSITION` | Lifecycle transition is not allowed | `state` |

`owner` is stored by identity and is otherwise opaque: the only check is that it is a non-empty
reference. A target explicitly released by `release()` uses `COLLIDER_RELEASED`; a record
invalidated by manager disposal uses `COLLIDER_DESTROYED`. Disposal marks all issued identities as
destroyed, so after disposal `getState(target)` reports `COLLIDER_DESTROYED` even for an identity that
had previously been released. Mutating methods report `MANAGER_DISPOSED` before resolving a target.

`FOREIGN_COLLIDER` applies only to a `Collider` handle whose hidden manager link differs from the
receiving manager. Identities are manager-scoped, so an integer from another manager is
`UNKNOWN_COLLIDER` in this manager. `hasCollider(target)` never throws: it returns `false` for any
malformed, unknown, foreign, released or destroyed target.

## Shape

`PhysicsError` exposes `name`, `code`, `message`, `phase`, `field`, `details` and the existing
`EngineError` diagnostic properties. `phase` is the invoked public operation name such as
`register`, `getState`, `setPose`, `setVelocity`, `setShape`, `setEnabled`, `step`, `release`,
`attach`, `suspend`, `resume` or `dispose`. `details` is deeply frozen and carries stable,
non-sensitive context such as the offending value kind or a resolvable target identity.

## Atomicity

- Validation and target resolution happen before mutation. A rejected operation leaves every
  identity, record, pose, velocity, shape, enabled state, overlap set, transition observation and
  operation history unchanged except for the rejection record itself.
- Every rejection records one failed operation and updates `lastFailure` with the same code, phase
  and field. A later successful operation updates `lastOperation` but leaves `lastFailure` visible.
- Rejected `getState(target)` calls record rejections; successful `getState`, `hasCollider`,
  `colliderIds`, `collisions()` and `diagnostics` reads never record operations.
- Rejections never invalidate the collision observation cache. They do invalidate the diagnostics
  cache so the new failure is visible on the next diagnostics read.
- Repeated `dispose()` and idempotent `attach()`, `suspend()` and `resume()` calls are not rejections
  and record nothing.
