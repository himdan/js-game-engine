# Event Error Contract

`EventError` extends `Error` and exposes frozen fields `name`, `code`, `message`, `details`, `phase`, and `field`.

| Code | Meaning |
|---|---|
| `INVALID_EVENT` | Publication shape invalid |
| `INVALID_EVENT_NAME` | `type` is not a trimmed non-empty string |
| `INVALID_PAYLOAD` | Payload is missing or not an object |
| `QUEUE_FULL` | Capacity reached; publish rejected atomically |
| `INVALID_TARGET` | Operation target/manager is not valid for this manager |
| `INVALID_STATE` | Operation invalid for current lifecycle state |
| `MANAGER_DISPOSED` | Manager disposed |
| `FOREIGN_MANAGER` | Manager belongs to another engine |

Rejected operations commit no queue or diagnostic state changes except `lastOperation`/`lastFailure` as documented. Stable `phase` values are `publish`, `snapshot`, `drain`, `clear`, `attach`, `suspend`, `resume`, and `dispose`.
