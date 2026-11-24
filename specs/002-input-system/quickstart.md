# Quickstart and Validation Guide: Input System

This guide defines how the Input System is validated end to end. It assumes the
Docker Compose environment from feature 001 is available; no host Node.js installation
is required.

## Prerequisites

- Docker Engine with the Docker Compose plugin.
- Repository root as the working directory.
- No runtime dependencies or npm install step.

## Development environment

```sh
docker compose run --rm engine-tests npm test
docker compose up --build engine-demo
```

The first command runs all unit and integration tests. The second serves the browser
demos at <http://localhost:8080/>; the Input System demo will be available at
<http://localhost:8080/examples/input-demo/>.

## Validation scenarios

### 1. Binding configuration

- Bind two controls to one action and verify either control activates it.
- Bind one control to two actions and verify rejection naming both actions.
- Declare an action keyboard-only and bind only a pointer control; verify rejection naming
  the action.
- Export bindings, import them again and verify identical action behavior.
- Attempt an import with an invalid entry and verify the previous bindings remain active.

Expected outcomes: binding validation rules in [`contracts/bindings.md`](./contracts/bindings.md)
and error details in [`contracts/errors.md`](./contracts/errors.md).

### 2. Per-cycle snapshot and edges

- Press once, send repeated signals while held, then release across several cycles.
- Verify exactly one press edge and one release edge, in order, with no repeats.
- Press and release within one cycle and verify both edges appear in the next snapshot.
- Read a snapshot mid-cycle, deliver new events and verify the snapshot is unchanged.

Expected outcomes: field shapes and ordering rules in [`contracts/snapshot.md`](./contracts/snapshot.md).

### 3. Interruptions and lifecycle

- Hold a key, simulate focus loss and tab suspension, and verify zero held state and zero
  stale edges afterward.
- Press a pointer button, leave the surface and verify `inside: false`, no held button and
  a release edge.
- Suspend an active controller and verify listener count drops to zero; resume and verify
  no held state returns.
- Dispose from active, suspended and detached states and verify all later operations fail.

Expected outcomes: lifecycle mapping in [`contracts/engine-integration.md`](./contracts/engine-integration.md)
and interruption rules in [`contracts/snapshot.md`](./contracts/snapshot.md).

### 4. Touch and scaling

- Start two touch contacts, bind one to an action and verify no cross-talk.
- Cancel a contact and verify only that contact clears.
- Move the pointer to known relative positions at two logical surface sizes and verify
  coordinates match within one logical pixel.

### 5. Soak and performance

```sh
docker compose run --rm engine-tests node --test tests/integration/input-soak.test.js
```

Expected outcomes: 10,000 cycles complete with once-only edges, stable allocation counts
and input processing under 1 percent of available frame time with 50 configured actions.

## Browser demonstration

With `engine-demo` running, open <http://localhost:8080/examples/input-demo/> and verify
that keyboard, pointer and touch controls activate the displayed actions, that pressing
pause stops action updates, and that dispose leaves the page inert. The demo uses only
the public API defined in [`contracts/input-api.md`](./contracts/input-api.md).

## Reference

- Feature requirements and success criteria: [`spec.md`](./spec.md)
- Entity definitions and validation rules: [`data-model.md`](./data-model.md)
- Decisions and rejected alternatives: [`research.md`](./research.md)
- Deterministic test doubles: [`contracts/testability.md`](./contracts/testability.md)
