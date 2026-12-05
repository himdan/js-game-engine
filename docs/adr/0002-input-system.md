# ADR-0002: Input System

**Status**: Accepted
**Date**: 2026-11-29
**Feature**: `specs/002-input-system`

## Context

The engine needs keyboard, pointer, and touch input with deterministic per-frame snapshots and no DOM coupling in game logic.

## Decision

- Add `InputController` with injected event sources, binding normalization, input event queue, and frozen per-cycle snapshots.
- Publish once-only press/release edges and coherent active states.
- Keep input optional and attached to engine lifecycle; no callbacks/promises/observers.

## Consequences

- Input is deterministic and testable with fake sources.
- Input remains additive and does not change engine core contracts.
