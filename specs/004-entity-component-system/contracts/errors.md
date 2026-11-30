# Error Contract: Entity and Component System

## Error shape

All thrown failures are `EntityError`, which extends the established `EngineError` shape:

| Field | Type | Description |
|---|---|---|
| `code` | String | Stable machine-readable code from `ENTITY_ERROR_CODES` |
| `message` | String | Human-readable explanation; wording is not contractual |
| `phase` | String | Operation that failed, such as `create`, `attach`, `remove`, `destroy`, `query` or `lifecycle` |
| `field` | String (optional) | Offending entity identity, component name or field |
| `details` | Object (optional) | Additional structured context |

Consumers MUST branch on `code`, never on message text. `ENTITY_ERROR_CODES` is frozen and
exported from the public surface. `RELEASE_FAILED` is a diagnostics-only code and is never
thrown to callers.

## Codes

| Code | Meaning |
|---|---|
| `INVALID_ENTITY` | Target is neither a string identity nor an `Entity` instance |
| `UNKNOWN_ENTITY` | Identity string is not live or known to this manager |
| `ENTITY_DESTROYED` | Operation targets a destroyed entity |
| `FOREIGN_ENTITY` | `Entity` reference is owned by another manager |
| `INVALID_COMPONENT_NAME` | Component name is missing, non-string, empty or whitespace-only |
| `INVALID_COMPONENT_DATA` | Component value is null, undefined, primitive or a function |
| `UNKNOWN_COMPONENT` | Read or removal targets an absent component name |
| `INVALID_QUERY` | Query requirement is not a non-empty array of valid names |
| `REENTRANT_RELEASE` | Mutating manager operation attempted from a release callback |
| `MANAGER_DISPOSED` | Manager operation attempted after manager disposal |
| `INVALID_TRANSITION` | Lifecycle operation is not allowed in the current manager state |
| `RELEASE_FAILED` | A component release callback threw; recorded in diagnostics only |

## Code, phase and field rules

| Operation / condition | Code | `phase` | `field` | `details` |
|---|---|---|---|---|
| Target is wrong type | `INVALID_ENTITY` | Calling operation | `'target'` | None |
| Identity string never created or not live | `UNKNOWN_ENTITY` | Calling operation | Supplied identity | None |
| Identity string of a destroyed entity | `ENTITY_DESTROYED` | Calling operation | Destroyed identity | None |
| `Entity` reference owned elsewhere | `FOREIGN_ENTITY` | Calling operation | Entity identity | None |
| Invalid component name | `INVALID_COMPONENT_NAME` | `attach`, `get` or `remove` | `'componentName'` | None |
| Invalid component value | `INVALID_COMPONENT_DATA` | `attach` | `'value'` | None |
| Read or remove absent component | `UNKNOWN_COMPONENT` | `get` or `remove` | Component name | `entityId` |
| Invalid query requirement | `INVALID_QUERY` | `query` | `'requiredNames'` | None |
| Mutation during release callback | `REENTRANT_RELEASE` | Calling operation | Operation token | `entityId`, `componentName` |
| Manager mutation after disposal | `MANAGER_DISPOSED` | Calling operation | Operation token | None |
| `attach`, `suspend`, `resume` from wrong state | `INVALID_TRANSITION` | `lifecycle` | `'state'` | `from`, `to` |
| Component release callback throws | `RELEASE_FAILED` | `release` | Component name | `entityId`, `notification`, `message` |

## Validation priority

1. `MANAGER_DISPOSED` for every mutating manager operation.
2. `REENTRANT_RELEASE` for every operation blocked by the release guard.
3. Name or query-shape validation before target resolution for component operations and
   queries.
4. Target resolution: `INVALID_ENTITY`, `FOREIGN_ENTITY`, `ENTITY_DESTROYED`,
   `UNKNOWN_ENTITY` in that order.
5. Component value validation before any map mutation.
6. Absence checks for reads and removals.

This ordering makes the most actionable input error win while guaranteeing that no rejected
operation changes state.

## Behavior rules

- A rejected operation throws `EntityError` and records the same code, phase and field in
  `manager.diagnostics.lastOperation`.
- Successful reads of entities and components do not record an operation; successful
  mutations and queries do.
- Invalid attachment, removal, destruction and query operations leave the registry and all
  component maps unchanged.
- A release callback failure is contained: it never escapes the manager operation, is
  recorded as `RELEASE_FAILED`, and does not stop remaining releases.
- Rejected operations never use `EngineError.RUNTIME_FAILURE`; that code remains reserved for
  engine-owned failures under the feature 001 contract.
- Engine `attachEntities()` failures use `EngineError.INVALID_TRANSITION` because they are
  engine lifecycle operations, not entity operations.
