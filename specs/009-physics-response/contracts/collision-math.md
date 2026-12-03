# Collision Math Contract: Physics Response

Extends 008 collision math. Strict overlap, pair ordering, and observation semantics remain unless specified below.

## Overlap detection (unchanged)

Use 008 strict overlap rules for rectangle-rectangle, circle-circle, rectangle-circle. Edge/tangent contact is non-overlap. Pairs are unique, `firstId < secondId`, sorted ascending by `firstId`, then `secondId`.

## Contact normal and penetration

For response-participating overlaps, compute deterministic normal and penetration:

| Pair | Normal | Penetration |
|---|---|---|
| Circle-circle | `n = normalize(delta)` where `delta = b.center - a.center`; if centers coincide, use `n = (1, 0)` | `radiusA + radiusB - length(delta)` |
| Rectangle-rectangle | Axis of minimum overlap from center delta; normal points from A to B along that axis | Minimum overlap amount along chosen axis |
| Rectangle-circle | `delta = circle.center - closestPoint(rect, circle.center)`; if zero, use axis from rect center to circle center, fallback `(1,0)`; normal points from rect to circle | `circle.radius - length(delta)` when center inside/closest-point case handled deterministically |

Normals are unit length or a documented deterministic fallback. All calculations use finite numbers from validated records.

## Impulse resolution

For pair (A,B) with normal `n` pointing from A to B:

- `rv = vB - vA`
- `vn = dot(rv, n)`
- If `vn > 0`, bodies are separating: skip impulse.
- `e = min(restitutionA, restitutionB)` (clarified: use lower restitution of the pair)
- `invA = A.bodyType === DYNAMIC ? 1/massA : 0`
- `invB = B.bodyType === DYNAMIC ? 1/massB : 0`
- `invSum = invA + invB`; if `invSum === 0`, skip (no dynamic participant).
- `j = -(1 + e) * vn / invSum`
- Apply impulse only to dynamic bodies:
  - `vA -= j * invA * n`
  - `vB += j * invB * n`

## Positional correction

After impulse, if still considered overlapping by computed penetration `p > 0` and `invSum > 0`:

- `correction = (p / invSum) * n`
- `A.pos -= correction * invA` for dynamic A
- `B.pos += correction * invB` for dynamic B

Static/kinematic positions never change from correction. This is deterministic positional slop-free correction for the first increment.

## Participation

Response applies only to enabled, active, non-released colliders. Pair participation:

- DYNAMIC-DYNAMIC: yes
- DYNAMIC-STATIC: yes
- DYNAMIC-KINEMATIC: yes
- STATIC-STATIC, STATIC-KINEMATIC, KINEMATIC-KINEMATIC: no

Disabled/released/destroyed: no.

## Determinism

- Pairs resolved in ascending `(firstId, secondId)`.
- No randomness, no time-based tolerance, no environment-dependent math beyond standard JS number semantics.
- Same inputs produce same post-step states and observations.

## Safety

If any computed velocity/position is non-finite, the step is invalid: do not commit partial response; reject atomically per error contract.