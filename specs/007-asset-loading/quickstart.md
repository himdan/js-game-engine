# Quickstart and Validation Guide: Asset Loading

This guide defines how Asset Loading is validated end to end. It assumes the Docker Compose
environment from feature 001 is available; no host Node.js installation is required.

## Prerequisites

- Docker Engine with the Docker Compose plugin.
- Repository root as the working directory.
- No runtime dependencies or npm install step.

## Development environment

```sh
docker compose run --rm engine-tests npm test
docker compose up --build engine-demo
```

The first command runs all unit and integration tests. The second serves repository examples at
<http://localhost:8080/>; the asset demo will be available at
<http://localhost:8080/examples/asset-demo/>.

## Validation scenarios

### 1. Registration and defaults

- Register two assets with distinct logical names and opaque source references.
- Verify identities are distinct integers in registration order and each state is `PENDING` with
  `null` result and `null` failure.
- Read both assets repeatedly and verify equivalent frozen metadata; mutate a caller-owned source
  afterward and confirm the asset layer never froze or copied it.
- Re-register a logical name, use an empty name or source, and target an unknown, released or
  foreign asset; verify each rejection reports a stable code and leaves state unchanged.

Expected outcomes: [`contracts/asset-api.md`](./contracts/asset-api.md) and
[`contracts/errors.md`](./contracts/errors.md).

### 2. Non-blocking loading and state observation

- Request loading on a pending asset and verify it becomes `LOADING` before any completion.
- Deliver an injected result and verify state becomes `LOADED` with the same result reference.
- Register a second asset, request loading, deliver a failure and verify state becomes `FAILED`
  with readable frozen failure metadata.
- Repeatedly request loading and verify `ALREADY_LOADING` with no duplicate work or record.
- Confirm no callback, promise, observer or separate completion signal is required to observe the
  outcome.

Expected outcomes: [`contracts/asset-api.md`](./contracts/asset-api.md) and
[`data-model.md`](./data-model.md).

### 3. Opaque references and snapshot stability

- Read a snapshot before completion, complete the asset, release it and dispose the manager.
- Verify the earlier snapshot still reports its original manager-owned metadata while opaque
  caller-owned source and result references remain the supplied references.
- Verify later snapshots reflect current state and never share mutable manager-owned records.
- Re-read diagnostics after each change and confirm reads do not append operations or change state.

Expected outcomes: [`contracts/asset-api.md`](./contracts/asset-api.md),
[`contracts/diagnostics.md`](./contracts/diagnostics.md) and
[`research.md`](./research.md).

### 4. Validation and atomic rejection

- Submit blank names, empty sources, malformed targets, foreign handles, duplicate names and
  invalid transitions.
- Verify each rejection reports `code`, `message`, `phase`, `field` and frozen diagnostic details.
- Compare all records, results, failures and identities before and after each rejection.
- Verify failed completions update the asset's failure record while `diagnostics.lastFailure`
  retains the latest rejected operation.

Expected outcomes: [`contracts/errors.md`](./contracts/errors.md) and
[`contracts/diagnostics.md`](./contracts/diagnostics.md).

### 5. Release, disposal and late completions

- Release a pending, loading or loaded asset and verify it leaves active tracking, its identity is
  retired and its result is cleared.
- Deliver a late completion after release and verify it is ignored with no record recreated.
- Deliver a late completion after disposal and verify `MANAGER_DISPOSED` with no state change or
  recreated record.
- Re-release an asset and verify `ASSET_RELEASED`.
- Dispose the manager with mixed asset states; verify empty identity list, zero count, rejected
  later mutations, readable diagnostics and idempotent repeated disposal.
- Create a fresh manager and verify it starts empty and accepts new registrations.

Expected outcomes: [`contracts/asset-api.md`](./contracts/asset-api.md) and
[`contracts/errors.md`](./contracts/errors.md).

### 6. Engine lifecycle and isolation

- Attach a manager in an engine created state; initialize, start, pause, resume, stop and change
  visibility.
- Verify asset snapshots stay equivalent at every lifecycle step and reads remain available while
  suspended.
- Verify an engine without an asset manager behaves exactly as in features 001–006 and that
  `engine.info` is unchanged.
- Dispose the engine and verify the asset manager is disposed once in the documented order.

Expected outcomes: [`contracts/engine-integration.md`](./contracts/engine-integration.md).

### 7. Soak and performance

```sh
docker compose run --rm engine-tests node --test tests/integration/asset-soak.test.js
```

Expected outcomes: 1,000 assets, 1,000 load-state updates, 10,000 state or diagnostics reads and 100
pause → resume → stop → start cycles plus visibility transitions complete with correct states,
unchanged snapshots, ignored late completions, exact diagnostics fields and mean read handoff below
0.167 ms, measured from the start to the end of the read loop with a test-only benchmark clock.

## Browser demonstration

With `engine-demo` running, open <http://localhost:8080/examples/asset-demo/>. The demo registers
opaque assets, requests loading, injects deterministic results and failures, reads state snapshots,
releases resources and shows live diagnostics. It uses only the public API in
[`contracts/asset-api.md`](./contracts/asset-api.md) and performs no real network or file loading.

## Reference

- Feature requirements and success criteria: [`spec.md`](./spec.md)
- Asset definitions and state rules: [`data-model.md`](./data-model.md)
- Decisions and rejected alternatives: [`research.md`](./research.md)
- Deterministic test doubles: [`contracts/testability.md`](./contracts/testability.md)
