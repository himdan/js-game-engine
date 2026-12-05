# ADR-0009: Physics Response

**Status**: Accepted
**Date**: 2026-12-01
**Feature**: `specs/009-physics-response`

## Context

Physics 008 detected collisions but did not resolve them. The engine needs deterministic response without breaking 008 observation contracts.

## Decision

- Extend `PhysicsManager` with body metadata, deterministic impulse/positional response, and preserved frozen collision observation order/shape.
- Keep `step(delta)` explicit and fixed-step; no continuous collision detection or advanced solvers.

## Consequences

- Basic playable physical interactions are possible.
- Point collision, layers, triggers, gravity/friction remain deferred.
