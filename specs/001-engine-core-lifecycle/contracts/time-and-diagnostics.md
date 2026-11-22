# Time and Diagnostics Contract

## Time service

| Rule | Value |
|---|---|
| Clock source | Monotonic timestamp from the frame scheduler; `performance.now()` only for start/reset seeding |
| Delta unit | Seconds |
| Maximum delta | 0.25 seconds (250 ms) |
| First frame after start or resume | Delta is 0 |
| Elapsed runtime | Sum of clamped deltas while running |
| Frame number | Increments once per executed update/render cycle |
| FPS | Observed rate derived from recent deltas; target comes from configuration |

## Frame order

1. Calculate frame timing.
2. Execute update hook.
3. Execute render hook unless paused or stopped.
4. Schedule the next animation frame.

## Diagnostics snapshot

`engine.info` returns a frozen object with: `state`, `frameNumber`, `deltaTime`,
`elapsedRuntime`, `fps`, `targetFPS`, `canvasWidth`, `canvasHeight`.

- The snapshot is refreshed once per frame.
- External writes are ignored and never mutate internal state.
- Collection overhead MUST remain under 1 percent of frame time.
- Diagnostics are observational and MUST NOT alter update or render behavior.
- The Game Loop and time service MUST reuse their internal timing record in steady
  state; no additional per-frame objects may be allocated by the core execution path.

## Testability

All timing inputs are injectable through fakes so tests can simulate long inactivity,
repeated timestamps and non-monotonic values without relying on wall-clock timing.
