# ADR-0006: Camera and Viewport

**Status**: Accepted
**Date**: 2026-11-30
**Feature**: `specs/006-camera-viewport`

## Context

The engine needs orthographic 2D cameras, viewport mapping, and world bounds without rendering or DOM coupling.

## Decision

- Add `CameraManager` with multiple cameras, active camera selection, viewport, zoom/rotation/position, bounds, and world/screen conversions.
- Projection uses a single canonical formula; diagnostics are frozen and observational.
- Camera absence falls back to identity for downstream systems that document it.

## Consequences

- Rendering can project world coordinates consistently.
- No culling, parallax, or multi-viewport composition in 006.
