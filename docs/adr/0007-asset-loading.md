# ADR-0007: Asset Loading

**Status**: Accepted
**Date**: 2026-12-01
**Feature**: `specs/007-asset-loading`

## Context

The engine needs centralized asset identity and lifecycle state without baking I/O or game-specific loaders into the core.

## Decision

- Add `AssetManager` with opaque handles, trimmed unique names, monotonic IDs, load/fail/release state machine, and frozen diagnostics.
- Sources/results remain opaque; core does not perform network/DOM loading.
- No progress, caching policy, or dependency graph in 007.

## Consequences

- Asset identity is stable and testable.
- Loader adapters and higher-level resource policies are deferred to a later feature.
