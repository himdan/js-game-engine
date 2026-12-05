# ADR-0001: Engine Core and Lifecycle

**Status**: Accepted
**Date**: 2026-11-28
**Feature**: `specs/001-engine-core-lifecycle`

## Context

The project needs a deterministic browser-native runtime foundation with clear lifecycle, time, diagnostics, and rendering boundaries, without runtime dependencies.

## Decision

- Implement `Engine`, `GameLoop`, `TimeService`, `Clock`, `EngineConfig`, `RuntimeDiagnostics`, and `Renderer` abstractions in dependency-free ES modules.
- Use a six-state lifecycle with explicit valid transitions and stable `EngineError` codes.
- Keep the render backend replaceable through `Renderer`/`Canvas2DRenderer`.
- Publish frozen diagnostics snapshots; keep `engine.info` as the engine-level view.

## Consequences

- Core behavior is testable in Docker with `node:test`.
- Subsystems attach through explicit engine attachment points.
- No event bus was included in 001; that gap is tracked for a later feature.
