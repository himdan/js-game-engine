# Quickstart and Validation Guide: Engine Core and Lifecycle

Use this guide to validate the design end to end after implementation. It references
the contracts and data model instead of duplicating them.

## Prerequisites

- Docker Engine with the Docker Compose plugin on the host.
- A modern evergreen browser with ES modules, Canvas 2D, requestAnimationFrame,
  performance.now and document.visibilityState.
- Node.js 20+ is provided inside the container; no host Node.js installation is required.

## Automated validation

From the repository root:

```sh
docker compose run --rm engine-tests npm test
```

Expected outcome: all unit and integration tests pass, covering configuration
defaults and rejections, every lifecycle transition, phase order, duplicate-loop
prevention, delta capping, visibility policy and disposal cleanup.

Detailed expectations are in [data-model.md](./data-model.md) and
[contracts/lifecycle.md](./contracts/lifecycle.md).

## Browser end-to-end validation

1. Start the containerized dependency-free Node static server:
   `docker compose up --build engine-demo`. Inside the container it runs
   `npm run serve` using only `node:http`, `node:fs` and `node:path`; no host Node.js,
   server package or non-JavaScript toolchain is required.
2. Open `http://localhost:8080/examples/minimal-demo/`.
3. Confirm the canvas initializes with no automatic loop start.
4. Start, pause, resume, stop and dispose using the demo controls.
5. Confirm the displayed state matches
   [contracts/engine-api.md](./contracts/engine-api.md) after each action.
6. Hide and reveal the tab; confirm the configured visibility policy in
   [contracts/time-and-diagnostics.md](./contracts/time-and-diagnostics.md) is
   reflected by the demo status.

Expected outcome: no unhandled errors, no duplicate cycles, and no residual
callbacks or listeners after disposal.

## Soak validation

Run the integration soak test included in `tests/integration/soak.test.js`:

```sh
docker compose run --rm engine-tests node --test tests/integration/soak.test.js
```

Expected outcome: 10,000 cycles complete with diagnostic overhead under 1 percent
of frame time and the 95th percentile frame delta within 2 milliseconds of the target
frame interval.

## Traceability

Success criteria SC-001 through SC-011 in [spec.md](./spec.md) are covered by the
unit suite, integration suite, browser demo, soak test and Docker Compose environment
above.
