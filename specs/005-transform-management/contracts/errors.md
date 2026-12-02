# Error Contract: Transform Management

## Error shape

All thrown failures are `TransformError`, which extends the established `EngineError` shape:

| Field | Type | Description |
|---|---|---|
| `code` | String | Stable machine-readable code from `TRANSFORM_ERROR_CODES` |
| `message` | String | Human-readable explanation; wording is not contractual |
| `phase` | String | Calling operation that failed, such as `register`, `setPosition`, `setParent`, `getWorld`, `lifecycle` or `dispose` |
| `field` | String (optional) | Offending input name from `target`, `x`, `y`, `rotation`, `scale`, `parentId` or `state` |
| `details` | Object (optional) | Additional structured context such as `entityId`, `parentId`, `from` or `to` |

Consumers MUST branch on `code`, never on message text. `TRANSFORM_ERROR_CODES` is frozen and
exported from the public surface. Engine-level registration failures use `EngineError` and are
not `TransformError`, as described in [`engine-integration.md`](./engine-integration.md).

## Codes

| Code | Meaning |
|---|---|
| `INVALID_ENTITY` | Target or proposed parent is neither a valid identity string nor a usable entity/transform reference |
| `UNKNOWN_TRANSFORM` | Identity string has no live transform in this manager |
| `DUPLICATE_TRANSFORM` | Entity identity already has a transform record in this manager |
| `FOREIGN_TRANSFORM` | Transform reference or entity reference is owned by another manager |
| `TRANSFORM_DESTROYED` | Operation targets a transform whose state is `DESTROYED` |
| `INVALID_POSITION` | Position coordinate is missing, non-numeric or non-finite |
| `INVALID_ROTATION` | Rotation value is missing, non-numeric or non-finite |
| `INVALID_SCALE` | Scale value is missing, non-numeric, non-finite or zero |
| `CYCLE_DETECTED` | Proposed parent is the target itself or one of its descendants |
| `MANAGER_DISPOSED` | Public operation attempted after manager disposal |
| `INVALID_TRANSITION` | Lifecycle operation is not allowed in the current manager state |

No other codes are introduced by this feature. `EngineError.RUNTIME_FAILURE` remains reserved for
engine-owned failures under the feature 001 contract.

## Code, phase and field rules

| Operation / condition | Code | `phase` | `field` | `details` |
|---|---|---|---|---|
| Target or parent has wrong type | `INVALID_ENTITY` | Calling operation | `'target'` or `'parentId'` | None |
| Identity string is not registered here | `UNKNOWN_TRANSFORM` | Calling operation | `'target'` or `'parentId'` | `entityId` |
| Transform or entity reference is owned elsewhere | `FOREIGN_TRANSFORM` | Calling operation | `'target'` or `'parentId'` | `entityId` |
| Target transform state is `DESTROYED` | `TRANSFORM_DESTROYED` | Calling operation | `'target'` or `'parentId'` | `entityId` |
| Identity already registered in this manager | `DUPLICATE_TRANSFORM` | `register` | `'target'` | `entityId` |
| Non-finite `x` or missing coordinate | `INVALID_POSITION` | `setPosition` | `'x'` | `entityId` |
| Non-finite `y` after valid `x` | `INVALID_POSITION` | `setPosition` | `'y'` | `entityId` |
| Non-finite rotation | `INVALID_ROTATION` | `setRotation` | `'rotation'` | `entityId` |
| Non-finite or zero scale | `INVALID_SCALE` | `setScale` | `'scale'` | `entityId` |
| Self-parent or descendant parent | `CYCLE_DETECTED` | `setParent` | `'parentId'` | `entityId`, `parentId` |
| Public operation after disposal | `MANAGER_DISPOSED` | Calling operation | `'state'` | `state: 'DISPOSED'` |
| `attach`, `suspend`, `resume` from wrong state | `INVALID_TRANSITION` | `lifecycle` | `'state'` | `from`, `to` |

A rejected `clearParent(target)` uses phase `clearParent`; a rejected read uses the read method
name as its phase. On success, operation records use `null` for `code`, `phase` and `field`.

## Validation priority

1. `MANAGER_DISPOSED` for every public operation except the `state` and `diagnostics` getters.
2. Field validation for supplied values: `INVALID_POSITION`, `INVALID_ROTATION`,
   `INVALID_SCALE`, then parent shape validation as `INVALID_ENTITY`.
3. Target resolution: `INVALID_ENTITY`, `FOREIGN_TRANSFORM`, `TRANSFORM_DESTROYED`,
   `UNKNOWN_TRANSFORM` in that order using field `target`.
4. Parent resolution with the same codes using field `parentId`.
5. `CYCLE_DETECTED` after both endpoints resolve, before the parent map is written.
6. `INVALID_TRANSITION` for lifecycle operations that are not idempotent in the current state.

This ordering makes the most actionable input error win while guaranteeing that no rejected
operation changes local values, parent links or registry contents.

## Behavior rules

- A rejected operation throws `TransformError`, records `outcome: 'rejected'` in
  `manager.diagnostics.lastOperation` with the same code, phase and field, and retains the same
  values in `lastFailure`.
- Successful setters, parent changes and `getWorld` reads record `outcome: 'success'`. Successful
  `getLocal`, `getParent`, `getChildren`, `hasTransform`, `state`, `transformIds` and
  `diagnostics` reads do not record an operation.
- Rejected reads also record a failure; `hasTransform` never rejects or records.
- Invalid registration, value updates, parent changes and reads leave every transform and parent
  link exactly as they were before the attempt.
- `onEntityDestroyed(entityId)` ignores unknown identities instead of throwing, so entity
  notifications cannot fail an entity operation.
- Engine `attachTransforms()` failures use `EngineError.INVALID_TRANSITION` because they are
  engine lifecycle operations, not transform operations.
