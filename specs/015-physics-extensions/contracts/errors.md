# Physics Error Contract

`PhysicsError` extends `Error` with frozen fields `name`, `code`, `message`, `details`, `phase`, `field`.

| Code | Meaning |
|---|---|
| `INVALID_BODY` | Body definition invalid |
| `INVALID_DELTA` | Delta is non-finite/non-positive per contract |
| `INVALID_PHYSICS_VALUE` | Acceleration, gravity, gravityScale, or friction invalid |
| `INVALID_LAYER` | Layer or mask invalid |
| `INVALID_TARGET` | Target is not a valid id/handle |
| `UNKNOWN_BODY` | No live body for target |
| `BODY_DESTROYED` | Body destroyed |
| `FOREIGN_BODY` | Body belongs to another manager |
| `INVALID_STATE` | Operation invalid for lifecycle state |
| `MANAGER_DISPOSED` | Manager disposed |
| `UNSUPPORTED_FEATURE` | Polygon/partitioning/CCD field supplied |

Stable phases include `configure`, `step`, `queryPoint`, `detect`, `publish`, and `dispose`. Rejections commit no body/config state changes except documented failure diagnostics.
