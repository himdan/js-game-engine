# Feature Specification: Event System

**Feature Branch**: `012-event-system`
**Created**: 2026-12-03
**Status**: Draft
**Input**: User description: "Add a centralized EventManager in src/events/ with queue-based publication and frozen event snapshots; no callbacks, promises, or observers; the engine owns and exposes it via engine.events; lifecycle publishes frozen events; engine.info remains unchanged; stable EventError codes/diagnostics; public exports."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Publish and Drain a Frozen Event Queue (Priority: P1)

A developer publishes named events with structured payloads during a frame and inspects the resulting queue through frozen snapshots. Publication is a one-way append to a bounded, ordered queue; consumers read snapshots without influencing publishers.

**Why this priority**: Centralized, deterministic event communication is a Phase 1 engine core capability and the foundation for later collision and lifecycle observability.

**Independent Test**: Publish events through the public manager API, read snapshots, drain the queue, and verify ordering, freeze behavior, bounds, and rejection of invalid input.

**Acceptance Scenarios**:

1. **Given** an attached event manager, **When** events are published in sequence, **Then** the queue contains frozen event snapshots in publication order with stable sequence numbers.
2. **Given** a payload object, **When** an event is published, **Then** the stored snapshot is frozen and later mutation of the caller's payload does not change it.
3. **Given** a full queue, **When** another publish is attempted, **Then** it is rejected atomically with a stable overflow error and the existing queue is unchanged.
4. **Given** an invalid name or non-object payload, **When** publication is attempted, **Then** it is rejected atomically with a stable field-level error.

---

### User Story 2 - Engine Lifecycle Publishes Frozen Events (Priority: P1)

A developer subscribes to engine lifecycle by reading `engine.events`; initialize, start, pause, resume, stop, and dispose produce documented frozen lifecycle events without changing `engine.info` or requiring game code to hook the engine internals.

**Why this priority**: Lifecycle observability must be available before collision events (015) and diagnostics (021) build on the same channel.

**Independent Test**: Drive the engine through lifecycle transitions with a fake manager, then assert the exact event types, ordering, frozen payloads, and unchanged `engine.info`.

**Acceptance Scenarios**:

1. **Given** an initialized engine with `engine.events` attached, **When** lifecycle transitions occur, **Then** one frozen event per transition is appended in transition order.
2. **Given** no attached event manager, **When** lifecycle transitions occur, **Then** behavior is unchanged from the existing engine contract.
3. **Given** a disposed manager, **When** further lifecycle transitions occur, **Then** no events are appended and no errors escape into the engine lifecycle.

---

### User Story 3 - Diagnostics, Safety, and Public Surface (Priority: P2)

A developer reads frozen diagnostics, relies on stable errors, and imports the event types through the public entry point without adding dependencies or coupling game logic to manager internals.

**Why this priority**: Stable diagnostics and exports make the subsystem testable and consistent with other engine modules.

**Independent Test**: Read diagnostics before/after operations, trigger invalid operations, verify stable codes and observational reads, and import the public API from the package entry point.

**Acceptance Scenarios**:

1. **Given** repeated diagnostics reads, **When** read 10,000 times, **Then** snapshots are frozen, bounded, and no queue state changes.
2. **Given** invalid targets or lifecycle misuse, **When** an operation is attempted, **Then** a stable `EventError` is thrown with documented `code`, `phase`, and `field`.
3. **Given** the public entry point, **When** imported, **Then** `EventManager`, `EventManagerState`, `EventError`, and `EVENT_ERROR_CODES` are exported alongside unchanged existing exports.

### Edge Cases

- **Empty queue**: reads return an empty frozen array; draining is a no-op.
- **Duplicate names**: event type names are trimmed non-empty strings; duplicates are allowed because events are records, not registry entries.
- **Payload mutation**: nested payload objects are deeply frozen at publication; owner/opaque references are not deep-cloned and are documented as pass-through.
- **Non-serializable payloads**: functions and opaque handles are stored by reference but never invoked; resolution is the consumer's responsibility.
- **Queue overflow**: bounded capacity is configurable at construction; overflow rejects atomically with `QUEUE_FULL` and increments a failure diagnostic.
- **Disposal**: terminal and idempotent; diagnostics remain readable; mutations reject with `MANAGER_DISPOSED`.
- **Engine not started**: lifecycle events follow the existing engine state machine; no event is published for a rejected transition.
- **Multiple publishes in one frame**: sequence numbers are monotonic and never reused, even after draining.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a centralized `EventManager` in `src/events/` with queue-based publication.
- **FR-002**: System MUST store and return deeply frozen event snapshots with stable monotonic sequence numbers.
- **FR-003**: System MUST NOT expose callbacks, promises, observers, subscriptions, or event emitters; all consumption is snapshot/drain based.
- **FR-004**: System MUST support bounded queue capacity with atomic overflow rejection.
- **FR-005**: System MUST validate event name and payload shape before mutation and reject invalid operations atomically.
- **FR-006**: System MUST provide frozen, bounded, observational diagnostics with operation and failure records.
- **FR-007**: System MUST expose stable `EventError` codes with `code`, `message`, `details`, `phase`, and `field`.
- **FR-008**: Engine MUST own the manager, expose it as `engine.events`, and publish documented frozen lifecycle events.
- **FR-009**: `engine.info` MUST remain unchanged; event state MUST NOT be exposed through it.
- **FR-010**: Engine behavior without an attached manager MUST remain unchanged.
- **FR-011**: System MUST add no runtime dependencies and MUST be testable headlessly with deterministic fakes.
- **FR-012**: System MUST export the public event API from the package entry point without breaking existing exports.
- **FR-013**: Manager disposal MUST be terminal and idempotent; diagnostics MUST remain readable after disposal.

### Key Entities *(include if feature involves data)*

- **EventManager**: Manager-owned queue, sequence counter, capacity, state, and diagnostics.
- **Event**: Frozen record with `sequence`, `type`, `payload`, and `publishedAt` tick/phase marker (no wall-clock).
- **EventDiagnosticsSnapshot**: Frozen observational read model.
- **EventError**: Stable error vocabulary for validation, lifecycle, and overflow failures.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of published events are stored in deterministic publication order with unique monotonic sequence numbers in repeated tests.
- **SC-002**: Event snapshots and diagnostics remain frozen across 10,000 repeated reads with no queue mutation.
- **SC-003**: All invalid publishes, targets, and lifecycle misuse reject atomically with 100% stable error code/phase/field behavior.
- **SC-004**: All documented engine lifecycle transitions produce exactly one frozen event when the manager is attached and none when it is detached.
- **SC-005**: Existing engine and subsystem tests pass with no regressions and `engine.info` is byte-for-byte unchanged in tests.
- **SC-006**: The subsystem operates with zero runtime dependencies and validates in Docker-only test runs.

## Assumptions

- The engine owns manager lifecycle; game code reads events rather than registering handlers.
- Queue capacity is a positive finite integer set at construction and never resized.
- Payloads are plain objects or frozen data; nested values are deeply frozen at publication.
- Sequence numbers are manager-local monotonic counters, not global engine identifiers.
- Lifecycle event types and payload fields are documented in `contracts/engine-integration.md` and remain stable for this increment.
- No network, DOM, wall-clock, or promise-based delivery is used; time markers are engine tick/phase values only.

## Scope

**In scope**: `src/events/` manager and error module, engine ownership and lifecycle publication, frozen snapshots, diagnostics, public exports, unit/integration/soak tests.

**Out of scope**: observers/callbacks/subscriptions, asynchronous delivery, event bus routing, cross-window/worker transport, persistence, prioritization, wildcard matching, and changes to `engine.info`.
