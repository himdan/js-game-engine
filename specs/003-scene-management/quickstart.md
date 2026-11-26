# Quickstart and Validation Guide: Scene Management

This guide defines how Scene Management is validated end to end. It assumes the Docker
Compose environment from feature 001 is available; no host Node.js installation is
required.

## Prerequisites

- Docker Engine with the Docker Compose plugin.
- Repository root as the working directory.
- No runtime dependencies or npm install step.

## Development environment

```sh
docker compose run --rm engine-tests npm test
docker compose up --build engine-demo
```

The first command runs all unit and integration tests. The second serves the browser demos
at <http://localhost:8080/>; the Scene Management demo will be available at
<http://localhost:8080/examples/scene-demo/>.

## Validation scenarios

### 1. Registration and activation

- Register two named scenes and verify both names appear in diagnostics with no active scene.
- Activate one scene and verify it is the only active scene.
- Switch to the other scene and verify `onExit` for the outgoing scene precedes `onEnter`
  for the incoming scene.
- Activate the already active scene again and verify no notification or transition record.
- Attempt duplicate, unknown and empty names and verify stable rejection with no state change.

Expected outcomes: [`contracts/scene-api.md`](./contracts/scene-api.md),
[`contracts/lifecycle.md`](./contracts/lifecycle.md) and
[`contracts/errors.md`](./contracts/errors.md).

### 2. Per-frame handoff

- With one scene active, verify one `onUpdate` followed by one `onRender` per frame.
- Switch between frames and verify only the incoming scene is notified afterward.
- Remove the active scene and verify many frames produce zero scene notifications.
- Send two handoffs with the same `frameNumber` and verify only one notification pair.
- Fail `onUpdate` and verify `onRender` is skipped for that frame only, the scene remains
  active and diagnostics record the failure.

Expected outcomes: [`contracts/engine-integration.md`](./contracts/engine-integration.md)
and [`contracts/diagnostics.md`](./contracts/diagnostics.md).

### 3. Lifecycle and pause

- Pause while a scene is active, run frames and verify no scene notification occurs.
- Attempt a switch while paused and verify `SCENE_PAUSED` with the active scene unchanged.
- Resume and verify the same scene is active without a new `onEnter`.
- Stop and verify the scene is suspended; dispose and verify every scene is disposed once.
- Verify an engine without an attached manager behaves exactly as in feature 001.

Expected outcomes: [`contracts/lifecycle.md`](./contracts/lifecycle.md) and
[`contracts/engine-integration.md`](./contracts/engine-integration.md).

### 4. Failure handling and reentrancy

- Fail `onEnter` and verify atomic rollback to the previous active scene.
- Fail `onExit` and verify the outgoing scene remains active.
- Call `activate` from inside a scene notification and verify `REENTRANT_NOTIFICATION`.
- Fail `onRender` and verify the next frame proceeds normally with the failure recorded.
- Confirm an ordinary engine hook failure still produces `RUNTIME_FAILURE` and stops the loop.

### 5. Disposal and isolation

- Dispose an inactive scene and verify other scenes remain activatable.
- Dispose the active scene and verify later frames produce no notifications.
- Dispose the manager and verify all later mutating operations reject.
- Create a new manager after disposal and verify it starts empty with no active scene.

### 6. Soak and performance

```sh
docker compose run --rm engine-tests node --test tests/integration/scene-soak.test.js
```

Expected outcomes: 50 registered scenes, 1,000 switches and 10,000 frames complete with
exactly one active scene after every switch, exit-before-enter order in 100% of samples,
and mean handoff time below 0.167 ms with bounded diagnostics records.

## Browser demonstration

With `engine-demo` running, open <http://localhost:8080/examples/scene-demo/>. Register a
title scene and a play scene, switch between them, and verify that only the active scene
updates and draws. Pause to stop both update and render notifications, resume to return to
the same scene, and dispose to leave the page inert. The demo uses only the public API in
[`contracts/scene-api.md`](./contracts/scene-api.md).

## Reference

- Feature requirements and success criteria: [`spec.md`](./spec.md)
- Entity definitions and state rules: [`data-model.md`](./data-model.md)
- Decisions and rejected alternatives: [`research.md`](./research.md)
- Deterministic test doubles: [`contracts/testability.md`](./contracts/testability.md)
