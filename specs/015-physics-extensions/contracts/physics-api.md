# Physics API Extension Contract

## Additive public exports

| Export | Kind | Purpose |
|---|---|---|
| `PhysicsError` | class | Stable physics error |
| `PHYSICS_ERROR_CODES` | frozen enum | Stable error codes |
| Physics config helpers | functions/constants | Documented in `data-model.md` |

Existing physics exports and `step(delta)` are unchanged.

## PhysicsManager additions

| Member | Signature | Behavior |
|---|---|---|
| Step | `manager.step(delta)` | Existing authority; applies documented integration and detection |
| Configure gravity | `manager.setGravity(vector)` | Finite vector; atomic validation |
| Point query | `manager.queryPoint(x, y)` | Frozen result with inclusive boundary matches |
| Layers | Body config `layer`/`mask` | Symmetric bitmask filtering |
| Triggers | Body config `trigger` | Observation/event only; no response |

## Compatibility

- No new config values: 008/009 step and observation results are unchanged.
- Trigger observations are additive to existing observation shapes.
- Collision events are optional via 012; observation still works when detached.
- No polygon, spatial partitioning, or CCD API is exposed.
