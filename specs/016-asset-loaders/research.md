# Research: Asset Loaders

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## R-001: Capability injection boundary

**Decision**: Host injects named capability functions (e.g., `image.decode`, `text.read`, `audio.resolve`); core loader adapters call only those functions.
**Rationale**: Keeps core free of DOM/network code and makes headless tests deterministic.
**Alternatives considered**: Direct `fetch`/`Image` usage was rejected by scope; global registration was rejected for test isolation.

## R-002: Adapter registry

**Decision**: Register adapters by kind (`image`, `audio-descriptor`, `json`) and required capability names; no adapter means `NO_LOADER` error.
**Rationale**: Small explicit registry supports extensibility without hidden behavior.
**Alternatives considered**: Automatic sniffing was rejected as ambiguous.

## R-003: Cache policy

**Decision**: Manager-scoped key cache with loaded and in-flight entries; duplicate requests reuse the same handle/state; unload removes the entry.
**Rationale**: Prevents duplicate work and preserves 007 opaque handle semantics.
**Alternatives considered**: Always-fresh loading was rejected as wasteful; global cache was rejected for test isolation.

## R-004: Progress snapshots

**Decision**: Freeze counts (`queued`, `inFlight`, `loaded`, `failed`) and an ordered array of `{ key, kind, state }` records; no timers or wall-clock fields.
**Rationale**: Deterministic observability fits Docker tests and frozen read contracts.
**Alternatives considered**: Percentage-based time estimates were rejected as nondeterministic.

## R-005: Dependency resolution

**Decision**: Topological ordering with tie-break by registration order; cycles and missing dependencies reject before any load begins.
**Rationale**: Atomic resolution avoids partial asset graphs.
**Alternatives considered**: Lazy on-demand resolution was rejected because it hides cycles until runtime.

## R-006: Compatibility with 007

**Decision**: Loaders produce/consume the existing opaque handle and state machine (`IDLE`/`LOADING`/`LOADED`/`FAILED`/`UNLOADED`); no new public handle type.
**Rationale**: Preserves 007 contracts and existing render integration.
**Alternatives considered**: New loader-specific handles were rejected as breaking.

## R-007: Errors/diagnostics

**Decision**: `AssetError` with frozen fields and stable codes including `NO_LOADER`, `CAPABILITY_UNAVAILABLE`, `LOAD_FAILED`, `PARSE_FAILED`, `DEPENDENCY_CYCLE`, `MISSING_DEPENDENCY`, `INVALID_KEY`, and manager lifecycle codes.
**Rationale**: Matches 010/012 patterns and SC-005.
**Alternatives considered**: Reusing generic errors was rejected for subsystem clarity.

## R-008: Test strategy

**Decision**: Fake capabilities for success/failure/parse cases; unit tests for adapters, cache, graph, errors, diagnostics; integration tests for 007 state machine and engine wiring; soak for frozen reads.
**Rationale**: Fully deterministic Docker validation with no browser.
