# Quickstart and Validation Guide: Camera and Viewport

This guide defines how Camera and Viewport is validated end to end. It assumes the Docker
Compose environment from feature 001 is available; no host Node.js installation is required.

## Prerequisites

- Docker Engine with the Docker Compose plugin.
- Repository root as the working directory.
- No runtime dependencies or npm install step.

## Development environment

```sh
docker compose run --rm engine-tests npm test
docker compose up --build engine-demo
```

The first command runs all unit and integration tests. The second serves the browser demos at
<http://localhost:8080/>; the camera demo will be available at
<http://localhost:8080/examples/camera-demo/>.

## Validation scenarios

### 1. Registration and defaults

- Register two cameras and verify identities are listed in registration order.
- Verify the first camera becomes active automatically and a later registration does not replace
  it.
- Read a fresh camera state and verify `{ position: { x: 0, y: 0 }, rotation: 0, zoom: 1, viewport: { width: 1, height: 1 }, bounds: null }`.
- Set position, rotation, zoom and viewport independently and verify unrelated fields and cameras
  are unchanged.
- Re-register an identity, target an unknown or destroyed camera, and pass a foreign camera;
  verify each rejection reports a stable code and leaves state unchanged.

Expected outcomes: [`contracts/camera-api.md`](./contracts/camera-api.md) and
[`contracts/errors.md`](./contracts/errors.md).

### 2. World-to-screen projection

- Set a known camera center, zoom, rotation and viewport size.
- Verify a point at the camera center projects to the viewport center.
- Verify zoom scales offsets and rotation counter-rotates offsets.
- Project the same point repeatedly and verify equivalent deeply frozen snapshots.
- Mutate the camera and verify an earlier snapshot is unchanged.
- Clear active selection and verify an omitted-target projection rejects `NO_ACTIVE_CAMERA`, while
  an explicit target still works.

Expected outcomes: [`contracts/math.md`](./contracts/math.md) and
[`contracts/camera-api.md`](./contracts/camera-api.md).

### 3. Screen-to-world inversion

- Invert the viewport center and verify it returns the camera position.
- Round-trip 1,000 world points and verify each result matches the original within 1e-9 per
  component.
- Submit a non-finite point coordinate and verify `INVALID_POINT` names `x` or `y`.
- Submit zero zoom and verify `INVALID_ZOOM` before any result is produced.

Expected outcomes: [`contracts/math.md`](./contracts/math.md) and
[`contracts/errors.md`](./contracts/errors.md).

### 4. Viewport and bounds

- Resize the viewport and verify position, rotation, zoom and active selection are unchanged.
- Set bounds and move the camera beyond an edge; verify the stored center is clamped.
- Increase zoom or viewport size until the visible rectangle exceeds bounds; verify the center
  becomes the bounds center.
- Rotate a bounded camera and verify the center does not move.
- Clear bounds and verify projections are no longer clamped.
- Submit invalid bounds and verify the exact offending field is reported with no state change.

Expected outcomes: [`contracts/bounds.md`](./contracts/bounds.md) and
[`contracts/diagnostics.md`](./contracts/diagnostics.md).

### 5. Entity destruction and disposal

- Destroy the active camera's entity and verify the first remaining camera in registration order
  becomes active.
- Destroy a non-active camera and verify active selection and unrelated cameras are unchanged.
- Dispose the manager and verify zero live cameras, cleared bounds and active selection, rejected
  later operations, and readable diagnostics with `state: 'DISPOSED'`.
- Create a fresh manager and verify it starts empty and accepts new registrations.

Expected outcomes: [`contracts/engine-integration.md`](./contracts/engine-integration.md),
[`contracts/camera-api.md`](./contracts/camera-api.md) and
[`contracts/diagnostics.md`](./contracts/diagnostics.md).

### 6. Engine lifecycle and isolation

- Attach an entity manager, transform manager and camera manager in either attachment order;
  initialize, start, pause, resume and stop the engine.
- Verify camera values, bounds and active selection are equivalent at every step.
- Verify entity destruction notifications reach the camera manager before camera disposal.
- Verify engine disposal follows scenes → entities → transforms → cameras → renderer → input and
  disposes the camera manager once.
- Verify an engine without a camera manager behaves exactly as in features 001–005 and that
  `engine.info` is unchanged.

Expected outcomes: [`contracts/engine-integration.md`](./contracts/engine-integration.md).

### 7. Soak and performance

```sh
docker compose run --rm engine-tests node --test tests/integration/camera-soak.test.js
```

Expected outcomes: 1,000 cameras, 1,000 updates, 10,000 projection or inversion reads and 100
pause → resume → stop → start cycles plus visibility transitions complete with no stale camera
records, no broken point snapshots, exact diagnostics fields and mean point-read handoff below
0.167 ms, measured from the start to the end of the read loop with a test-only benchmark clock.

## Browser demonstration

With `engine-demo` running, open <http://localhost:8080/examples/camera-demo/>. The demo places
a transform hierarchy in the world, then pans, rotates and zooms the camera to show frozen screen
snapshots changing while local transforms stay fixed. It also demonstrates screen-to-world
conversion, bounds clamping, invalid input rejection, active-camera fallback on entity
destruction, pause/resume and live diagnostics. The demo uses only the public API in
[`contracts/camera-api.md`](./contracts/camera-api.md).

## Reference

- Feature requirements and success criteria: [`spec.md`](./spec.md)
- Camera definitions and state rules: [`data-model.md`](./data-model.md)
- Decisions and rejected alternatives: [`research.md`](./research.md)
- Deterministic test doubles: [`contracts/testability.md`](./contracts/testability.md)
