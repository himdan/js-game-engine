# Research: Asset Loading

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

No unresolved `NEEDS CLARIFICATION` items remain in Technical Context. The two specification clarifications are resolved below by R-001 and R-002.

## R-001: Opaque source references and results with manager-owned frozen metadata

**Decision**: Treat source references and load results as caller-owned opaque references. Validate only source presence and non-emptiness, store and return the supplied reference as-is, and never clone, freeze, decode, render or interpret it. Asset snapshots deeply freeze manager-owned metadata (`id`, `name`, `state`, failure record and snapshot container) while leaving `source` and `result` as pass-through references. Callers remain responsible for mutating those values after delivery.

**Rationale**: This implements the 2026-11-30 clarification and FR-007/FR-014/FR-016/SC-016. The engine must not assume a transport, file format, decoding path or browser image behavior. Freezing caller objects would overreach ownership and can be impossible or destructive for arbitrary resources; copying them would imply interpretation and could duplicate expensive resources. Freezing manager-owned metadata prevents snapshots from becoming mutable back doors into manager state and follows the feature 006 snapshot pattern.

**Alternatives considered**: Deep-freezing or cloning source/result values was rejected by clarification and opacity requirements. Returning live internal records was rejected because later requests, completions, releases or disposal must not change earlier snapshots. Serialized source descriptors were rejected because they would couple the layer to a transport or format. Omitting source/result from snapshots was rejected by FR-007.

## R-002: State-read-only completion observation with no separate notice

**Decision**: Completions and failures are recorded by deterministic manager operations (`complete` and `fail`) that move a `LOADING` asset to `LOADED` or `FAILED`. Developers observe outcomes only by reading asset state; there is no callback, event, observer hook or separate completion notice in this increment. A load request is accepted only from `PENDING` and must make `LOADING` observable before any completion is delivered. State and diagnostics reads are observational and never advance lifecycle state, create work or append operation records.

**Rationale**: FR-008, FR-010, FR-011, FR-015, FR-032 and FR-035, with SC-003 and SC-015, define state as the single authority for outcomes. Polling a stable snapshot removes subscriber-ordering and delivery races, works with injected completions, and avoids browser, network and wall-clock timing. This follows the feature 006 on-demand read decision: correctness does not depend on frame propagation or scheduler hooks.

**Alternatives considered**: Callback, promise or event-delivery mechanisms were rejected because they add a second delivery channel that can diverge from state and require extra lifecycle management. Game-loop-driven notification was rejected as scheduler coupling. Hybrid notice-plus-state delivery was rejected as duplicate mechanism without requirement. Making reads advance state was rejected by FR-015 and FR-032.

## R-003: Dedicated manager with prior engine integration vocabulary

**Decision**: Provide a dedicated `AssetManager` with frozen `AssetManagerState` values `DETACHED`, `ACTIVE`, `SUSPENDED` and `DISPOSED` (`DISPOSED` terminal), an ordered manager-scoped registry, non-reused identities, and all validation and mutation through the manager. `Engine.attachAssets(manager)` mirrors `attachEntities()`, `attachTransforms()` and `attachCameras()`: it is allowed once while the engine is `CREATED`, exposes a read-only `engine.assets`, and leaves `engine.info` and configuration unchanged. Initialize, start and resume map to active state; pause, stop and hidden visibility map to suspended state. Lifecycle and visibility calls never alter assets, and reads or operations remain available while suspended. Engine disposal disposes the attached manager once, after cameras and before the renderer.

**Rationale**: A single manager preserves separation of concerns from rendering, scenes, input, physics, audio, animation, UI and game logic (constitution Principles 2 and 4; FR-001, FR-021 and FR-022). Reusing the prior attachment and state vocabulary minimizes new concepts and keeps engines without an asset manager behaviorally unchanged. No game-loop hook is needed because completion is injected rather than frame-driven.

**Alternatives considered**: Scene-owned, renderer-owned or component-embedded assets were rejected because they duplicate ownership and couple loading to rendering or game objects. Engine-global configuration or `engine.info` fields were rejected by the closed feature 001 contracts. Attaching after initialization or adding per-frame asset updates was rejected as inconsistent with prior subsystems and lifecycle-neutral requirements.

## R-004: Stable error vocabulary with atomic validation and bounded diagnostics

**Decision**: Introduce `AssetError` extending `EngineError` and a frozen `ASSET_ERROR_CODES` vocabulary covering invalid targets, unknown or destroyed assets, foreign handles, invalid names or sources, duplicate names, invalid transitions, repeated load requests, invalid results or failures, manager disposal and invalid lifecycle transitions. Every rejection exposes `name`, `code`, `message`, `phase`, `field` and `details` in the established error shape. Validate targets, inputs and transitions before any mutation so a rejected operation leaves records, results, failures and identities unchanged. Diagnostics expose only `state`, `assetCount`, `assetIds`, `lastOperation` and `lastFailure`, with frozen nested records, and remain readable after disposal.

**Rationale**: Stable codes and field names make assertions precise and independent of message wording; recording the same values in diagnostics preserves observability without instrumenting game code. Bounding records to the latest operation and failure avoids unbounded logs and follows 006 R-009. Atomic validation satisfies FR-026, FR-027, SC-007 and SC-008.

**Alternatives considered**: Raw `EngineError` or another subsystem’s error class was rejected because callers could not distinguish asset failures. Message-based handling was rejected as brittle. Unbounded event logs or exposing live maps and records in diagnostics were rejected because of growth and mutable-back-door risks. Throwing without recording was rejected because rejections must remain diagnosable.

## R-005: Deterministic testing without browser, network, wall-clock time or dependencies

**Decision**: Implement with native ES modules and zero runtime dependencies. Tests use the built-in `node:test` runner through the existing Docker Compose `engine-tests` service. Names, source references, results and failures are supplied directly by deterministic test helpers; no test uses `fetch`, DOM globals, canvas, `requestAnimationFrame`, `Date.now()` or `performance.now()` outside the dedicated benchmark boundary. Validation covers registration and read isolation, injected success and failure sequences, repeated snapshots, rejection atomicity, release and disposal with late completions, lifecycle neutrality, diagnostics, and a soak case with 1,000 assets, 10,000 reads and 100 engine cycles. `package.json` keeps `"dependencies": {}`.

**Rationale**: Constitution Principles 7 and 10 and 006 R-011 require independent, repeatable subsystem tests. Injected completion inputs make asynchronous behavior assertable without real timing or I/O, while Docker-only validation avoids host toolchain drift and new installation steps (FR-033, FR-034 and SC-014).

**Alternatives considered**: Real network or image loading and browser-only harnesses were rejected as nondeterministic and outside opacity. Timer- or frame-driven completions were rejected because correctness would depend on wall-clock scheduling. Adding npm packages or a host Node installation was rejected by the no-dependency and no-installation constraints. Tests reaching into private manager internals were rejected in favor of public observable state and diagnostics.

## R-006: Release and disposal safety with late completion ignoring

**Decision**: Release removes an asset from active tracking, retires its record with `released` set, releases any held result and retains a retired identity so later target resolution is stable and identities are never reused. Completions delivered for unknown, released or already settled assets are ignored without recreating or altering records; completion after manager disposal rejects `MANAGER_DISPOSED`. `dispose()` clears records, results and failures, stops tracking pending and loading work, destroys tracked records, marks the manager `DISPOSED` as terminal, rejects later mutating operations except repeated `dispose()`, and leaves diagnostics readable with disposed state, zero assets and empty identities. Repeated disposal is idempotent and records no second disposal; a fresh manager starts empty.

**Rationale**: Late asynchronous delivery is a common stale-state source; ignoring it after release or disposal is safer than throwing or reviving records. Tombstones preserve the stable rejection vocabulary and identity guarantee without keeping active resources. Explicit terminal disposal and idempotence match prior manager lifecycles and satisfy FR-017, FR-018, FR-024, FR-025, SC-009 and SC-011.

**Alternatives considered**: Allowing callbacks to recreate records was rejected as stale-state revival. Deleting tombstones and reusing identities was rejected by the no-reuse requirement. Public cancellation or generation tokens were rejected because individual in-progress cancellation is outside this increment. Throwing on late completion for retired or settled targets was rejected because those targets are no longer observable; `MANAGER_DISPOSED` remains the explicit rejection for operations delivered to a disposed manager.

## R-007: Pure validation and snapshot helpers

**Decision**: Keep name validation, source validation, target shape checks, failure-shape checks and snapshot construction in a pure `src/asset/AssetValidation.js` module. The manager owns state transitions, recording and registry mutation; helpers return normalized values or throw `AssetError` without touching manager state. Snapshot helpers build manager-owned frozen structures from plain inputs.

**Rationale**: The established camera and transform layout separates pure rules from stateful coordination, making validation and snapshot field order independently testable and preventing accidental mutation during reads. This supports FR-026, FR-027, FR-029 and FR-032.

**Alternatives considered**: Inlining validation in `AssetManager.js` was rejected because it would duplicate logic across registration, completion, failure and release paths. Sharing error classes from another subsystem was rejected because the code vocabulary is asset-specific. Allowing helpers to mutate manager state was rejected because rejected operations must remain atomic.

## R-008: Docker-only validation with no dependency changes

**Decision**: Leave `package.json`, `compose.yaml` and `scripts/serve.js` unchanged. Validation runs through `docker compose run --rm engine-tests npm test`, focused `node --test` invocations and the existing static server for `examples/asset-demo/`. The demo uses only public exports and never requires a host installation step.

**Rationale**: Features 001–006 established a reproducible container-only workflow, and FR-034/SC-014 require zero added runtime dependencies and no new installation step. Keeping infrastructure unchanged prevents environment drift and makes regression comparison straightforward.

**Alternatives considered**: Adding a test runner package, a browser harness or host-side tooling was rejected as unnecessary and contrary to the project constraints. Changing the static server or Compose services was rejected because the existing server already serves repository files and demos.
