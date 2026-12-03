# Collision Math Contract: Physics

Collision detection is exact for the two supported shapes, deterministic and based only on stored
poses and shapes. It uses no epsilon, tolerance, wall clock, frame count, scheduler, callback or
observer. Results are delivered only by reading `manager.collisions()`.

## Strict overlap rules

A pair overlaps only when the relevant comparison is strictly true. Equality is never overlap.

| Pair | Condition for overlap |
|---|---|
| Rectangle–rectangle | With half-extents `aw = a.width / 2`, `ah = a.height / 2`, `bw = b.width / 2`, `bh = b.height / 2`: `Math.abs(a.x - b.x) < aw + bw` **and** `Math.abs(a.y - b.y) < ah + bh` |
| Circle–circle | With `dx = a.x - b.x`, `dy = a.y - b.y`: `dx * dx + dy * dy < (a.radius + b.radius) * (a.radius + b.radius)` |
| Rectangle–circle | Clamp the circle center to the rectangle bounds: `qx = Math.max(a.x - a.width / 2, Math.min(circle.x, a.x + a.width / 2))` and `qy = Math.max(a.y - a.height / 2, Math.min(circle.y, a.y + a.height / 2))`; then `dx = circle.x - qx`, `dy = circle.y - qy`, and require `dx * dx + dy * dy < circle.radius * circle.radius` |

The comparison is symmetric; the rectangle may be either member of a rectangle–circle pair.
Exact edge contact, tangent contact and equality at any boundary produce no overlap. Shapes are
axis-aligned only; rotation, polygons and three-dimensional volumes are unsupported.

## Participants and pair ordering

- Only active, enabled colliders participate in overlap computation or transition sets.
- Disabled, released and disposal-destroyed colliders contribute no pair to `currentPairs`,
  `enteredPairs` or `exitedPairs`.
- Self-pairing is excluded; a collider is never paired with itself.
- Every pair is emitted once with `firstId < secondId`.
- Pair arrays are sorted by ascending `firstId`, then ascending `secondId`.
- The same ordering applies to `currentPairs`, `enteredPairs` and `exitedPairs`.

## Step and transition computation

For each accepted `step(delta)`:

1. Build the pre-step overlap set from enabled colliders at their current poses using the rules
   above.
2. Integrate every enabled collider linearly: `x += velocityX * delta` and
   `y += velocityY * delta`. Disabled colliders keep both pose and velocity unchanged.
3. Build the post-step overlap set from enabled colliders at their new poses.
4. Set `enteredPairs` to pairs present in the post-step set but absent from the pre-step set, and
   `exitedPairs` to pairs present in the pre-step set but absent from the post-step set.
5. Increment `stepCount` and record one operation.

Before the first accepted step, both `enteredPairs` and `exitedPairs` are empty even when colliders
already overlap. Each step replaces the stored transition sets; a step with no changes produces
empty transition arrays. A rejected step leaves poses, overlap sets, transition sets and `stepCount`
unchanged.

Explicit `setPose`, `setVelocity`, `setShape`, `setEnabled`, `register` and `release` operations do
not retroactively enter or exit a pair. They affect only the overlap set computed for the next
observation. A pair created by a pose edit appears in `currentPairs` but is not recorded as entered
until a later step performs the pre/post comparison. Conversely, a pair removed by a pose edit
leaves `currentPairs` but is not recorded as exited until a later step.

At observation build time, the stored transition sets are filtered to pairs whose two identities
are still active and enabled. A later disable or release therefore removes affected pairs from
both `enteredPairs` and `exitedPairs` while preserving the recorded transitions of pairs that remain
active and enabled. Disposal clears all records, so every observation array is empty afterward.

## Observation record

`collisions()` returns one frozen `CollisionObservation`. Fields appear in this exact order:

| Field | Type | Description |
|---|---|---|
| `step` | integer | `stepCount` when the observation is built; `0` before the first step |
| `currentPairs` | frozen `CollisionPair[]` | Overlaps among active, enabled colliders at observation build time |
| `enteredPairs` | frozen `CollisionPair[]` | Pairs that began overlapping during the most recent step and remain participating |
| `exitedPairs` | frozen `CollisionPair[]` | Pairs that ended overlapping during the most recent step and remain participating |
| `currentCount` | integer | `currentPairs.length` |
| `enteredCount` | integer | `enteredPairs.length` |
| `exitedCount` | integer | `exitedPairs.length` |

A `CollisionPair` has fields in this exact order:

| Field | Type | Description |
|---|---|---|
| `firstId` | integer | Lower collider identity |
| `secondId` | integer | Higher collider identity |

The observation, every array and every nested pair record are deeply frozen. Diagnostics counts use
the same arrays and filtering rules.

## Cache rules

- Repeated `collisions()` reads with no observable change return the same frozen observation object
  and append no operation.
- The cache is invalidated by accepted operations that change manager-owned observable state:
  `register`, `setPose`, `setVelocity`, `setShape`, `setEnabled`, `step`, `release`, `dispose` and
  state-changing `attach`/`suspend`/`resume` transitions.
- Reads, rejections and idempotent lifecycle no-ops never invalidate the collision observation
  cache or mutate state.
- An already returned observation never changes when later steps, edits, releases or disposal occur.
