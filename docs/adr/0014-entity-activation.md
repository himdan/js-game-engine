# ADR 0014: Entity Activation

## Status

Accepted

## Context

004 provides stable entity identities, components, and lifecycle but has no explicit active/inactive state. Roadmap Phase 3 requires activation/deactivation without destroying entities, and later systems need a stable flag to honor.

## Decision

- Add per-entity `active` boolean (default `true`) to `EntityManager` records and frozen snapshots.
- Expose `setActive(id, active)` (strict boolean, idempotent) and `isActive(id)`; invalid/unknown/destroyed/foreign/disposed targets throw stable `EntityError`s.
- Keep activation independent (no parent-child propagation) and lifecycle-safe: scene/engine pause-resume does not mutate active state; destroy/dispose retire access.
- Extend entity diagnostics additively with `activeCount`, `inactiveCount`, and `lastFailure` while preserving existing 004 fields and `engine.info`.

## Consequences

- 004 contracts remain compatible; existing diagnostics gain additive fields.
- Systems decide how to process inactive entities; activation does not remove entities from registries.
- No runtime dependencies; validation remains Docker-only.
