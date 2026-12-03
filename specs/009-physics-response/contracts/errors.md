# Physics Error Contract: Physics Response

Extends 008 error contract. Existing codes, phases, atomicity, and `PhysicsError` shape remain.

## Additive/clarified codes

| Code | Trigger | Field |
|---|---|---|
| `INVALID_COLLIDER_VALUE` | Existing triggers, plus invalid `bodyType`, `mass`, `restitution`, body properties object shape, unknown body property field, or non-finite response output detected before commit | `bodyType`, `mass`, `restitution`, `properties`, or relevant field |

`INVALID_BODY` may be introduced only if explicitly added to `PHYSICS_ERROR_CODES` and all contracts/tests/docs; default is to reuse `INVALID_COLLIDER_VALUE` for consistency with 008.

## Validation rules

- `bodyType`: must be one of exported `BodyType` values; else `INVALID_COLLIDER_VALUE`, field `bodyType`.
- `mass`: finite number > 0; else `INVALID_COLLIDER_VALUE`, field `mass`.
- `restitution`: finite number >= 0 and <= 1; else `INVALID_COLLIDER_VALUE`, field `restitution`.
- `setBody(target, properties)`: `properties` must be plain object; unknown keys reject `INVALID_COLLIDER_VALUE`, field `properties` (or specific key field per contract decision). All fields validated before any mutation.

## Atomicity

- Any invalid response input rejects before mutating collider records.
- If response computation produces non-finite velocity/position, step rejects atomically; no collider pose/velocity/response metadata/observation/stepCount changes commit except rejection/failure records.
- Rejections invalidate diagnostics cache only as per 008; observation cache unchanged on rejection.

## Compatibility

Existing 008 error codes and meanings remain unchanged. Errors still include frozen `details`, `phase`, `field`, `code`, `message`.