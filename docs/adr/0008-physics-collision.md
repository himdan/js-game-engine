# ADR-0008: Physics and Collision

**Status**: Accepted
**Date**: 2026-12-01
**Feature**: `specs/008-physics-collision`

## Context

The engine needs deterministic 2D collision detection and explicit simulation stepping without hidden frame coupling.

## Decision

- Add `PhysicsManager` with rectangle/circle colliders, velocity integration, explicit `step(delta)`, frozen collision observations, and stable diagnostics/errors.
- No point collision, layers/filtering, triggers, collision events, gravity/friction/acceleration in 008.

## Consequences

- Physics behavior is deterministic and testable.
- Response and advanced physics are additive follow-up features.
