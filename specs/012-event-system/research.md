# Research: Event System

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## R-001: Queue, not observer

**Decision**: Use a bounded FIFO queue with snapshot reads and an explicit drain operation; no callbacks, promises, or observers.
**Rationale**: Matches the user constraint and makes frame-level event delivery deterministic and headlessly testable.
**Alternatives considered**: Emitter/observer patterns were rejected as explicitly out of scope; promise delivery would introduce nondeterministic timing.

## R-002: Module layout

**Decision**: Place the manager in `src/events/` with a companion `src/errors/EventError.js`, following the 010 subsystem pattern.
**Rationale**: Preserves modular architecture and separation of concerns; errors stay in the established error vocabulary location.
**Alternatives considered**: Folding events into `src/engine/` was rejected because it couples storage to lifecycle code.

## R-003: Frozen snapshots and payloads

**Decision**: Deep-freeze payloads at publication; freeze each event record and all list snapshots; never mutate published records.
**Rationale**: Guarantees observational reads and prevents consumer mutation from corrupting the queue (FR-002, SC-002).
**Alternatives considered**: Shallow freezing was rejected because nested payload mutation would still be observable.

## R-004: Sequence and bounds

**Decision**: Manager-local monotonic sequence counter, never reused; fixed positive finite capacity set at construction; overflow rejects atomically with `QUEUE_FULL`.
**Rationale**: Stable ordering and bounded memory in long-running games.
**Alternatives considered**: Unbounded growth was rejected for memory safety; reusable indices would break event identity.

## R-005: Engine ownership

**Decision**: `engine.attachEvent(manager)` while `CREATED`; `engine.events` getter; lifecycle publishes frozen events; `engine.info` unchanged.
**Rationale**: Mirrors 010 `attachRender` ownership and lifecycle mapping while preserving public stability.
**Alternatives considered**: Global singleton was rejected because it breaks independent test isolation.

## R-006: Lifecycle event vocabulary

**Decision**: Publish `engine:init`, `engine:start`, `engine:pause`, `engine:resume`, `engine:stop`, `engine:dispose` with payload `{ sequence, phase }`; no event for rejected transitions.
**Rationale**: Small stable vocabulary covers Phase 1 needs and future diagnostics integration.
**Alternatives considered**: Generic `engine:transition` with mutable `from`/`to` was rejected because stable per-transition types are easier to test.

## R-007: Errors and diagnostics

**Decision**: `EventError` with frozen `code`, `details`, `phase`, `field`; diagnostics include state, queue size/limit, published/drained counts, `lastOperation`, `lastFailure`.
**Rationale**: Consistent with 010 `RenderError` and diagnostics patterns; supports stable failure assertions.
**Alternatives considered**: Generic `EngineError` was rejected for subsystem clarity.

## R-008: Test strategy

**Decision**: Unit tests for queue, freeze, validation, overflow, errors, diagnostics; integration tests for engine lifecycle and soak for 10,000 observational reads.
**Rationale**: SC-001 through SC-006 require deterministic, repeatable Docker validation without a browser.
**Alternatives considered**: Real browser event timing was rejected as nondeterministic and dependency-heavy.
