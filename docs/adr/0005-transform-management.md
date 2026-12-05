# ADR-0005: Transform Management

**Status**: Accepted
**Date**: 2026-11-30
**Feature**: `specs/005-transform-management`

## Context

The engine needs local/world spatial state and parent/child hierarchy without rendering, physics, or frame-driven mutation.

## Decision

- Add `TransformManager` storing local position/rotation/scale, ordered parent/child relationships, and frozen world snapshots.
- World state is computed on read; hierarchy changes do not rewrite local values.
- Observers are explicit and lifecycle-safe.

## Consequences

- Spatial data is reusable by camera/render/physics systems.
- No matrices are exposed publicly; the math model stays simple and deterministic.
