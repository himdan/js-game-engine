# ADR-0012: Event System

**Status**: Accepted
**Date**: 2026-12-03
**Feature**: `specs/012-event-system`

## Context

The engine needs deterministic, inspectable event communication for lifecycle and future subsystems without introducing callbacks, promises, observers, or runtime dependencies.

## Decision

- Add `EventManager` in `src/events/` with bounded FIFO queue, monotonic sequence numbers, and deeply frozen event snapshots.
- Consumption is snapshot/drain/clear only; no subscriptions or emitters.
- Engine owns an optional manager via `attachEvents`/`attachEvent`, exposes `engine.events`, and publishes frozen lifecycle events.
- `engine.info` remains unchanged; diagnostics live on `engine.events.diagnostics`.
- Stable `EventError` codes cover validation, overflow, lifecycle, and disposal.

## Consequences

- Lifecycle and future collision/tooling events have a common deterministic channel.
- Queue capacity bounds memory; overflow is explicit.
- No callback coupling; consumers poll snapshots explicitly.
