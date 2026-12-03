# Diagnostics Contract: Physics Response

Extends 008 diagnostics contract. Existing `PhysicsDiagnosticsSnapshot` field order remains unchanged.

## Snapshot fields (unchanged order)

| Field | Type | Description |
|---|---|---|
| `state` | `PhysicsManagerState` | Manager state |
| `colliderCount` | integer | Active collider count |
| `colliderIds` | frozen integer array | Active IDs in registration order |
| `stepCount` | integer | Accepted steps |
| `currentPairCount` | integer | Current observation pair count |
| `enteredPairCount` | integer | Current observation entered count |
| `exitedPairCount` | integer | Current observation exited count |
| `lastOperation` | frozen OperationRecord or null | Last recorded operation |
| `lastFailure` | frozen FailureRecord or null | Last rejection |

No additive fields are required in this increment. Any future additive fields must be appended at the end and documented.

## Operation recording

`setBody` is a recorded mutating operation on success or rejection, using operation name `setBody` and target colliderId. Existing operation names remain.

## Invariants

- Diagnostics remain deeply frozen and observational.
- Reads do not append operations.
- Cache invalidates only on observable changes per 008, plus accepted `setBody`.
- Diagnostics remain readable after disposal.