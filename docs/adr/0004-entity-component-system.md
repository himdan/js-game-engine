# ADR-0004: Entity and Component System

**Status**: Accepted
**Date**: 2026-11-30
**Feature**: `specs/004-entity-component-system`

## Context

The engine needs opaque entities with named components and deterministic identity queries, without game-specific component semantics in the core.

## Decision

- Add `EntityManager` with opaque handles, monotonic IDs, named component storage, and frozen diagnostics.
- Component release is explicit on replacement, removal, destruction, and disposal.
- No activation/deactivation semantics in 004; that gap is tracked as a later feature.

## Consequences

- Composition is flexible and testable.
- Higher-level systems observe identity only; no hidden coupling.
