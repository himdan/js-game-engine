# Research: MVP Game

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## R-001: Example-only scope

**Decision**: Place all game code under `examples/mvp-game/` and import exclusively from the package public entry point.
**Rationale**: Proves the MVP API surface and avoids core coupling (FR-006, SC-003).
**Alternatives considered**: Adding demo hooks to core was rejected as scope creep.

## R-002: Gameplay loop

**Decision**: Simple collect-and-avoid loop: move a player entity, collect trigger pickups, avoid solid obstacles, score increases on pickup, status changes on collision.
**Rationale**: Exercises input, physics, triggers, assets, camera, and rendering without complex rules.
**Alternatives considered**: A platformer with jump physics was rejected because CCD is out of scope.

## R-003: Deterministic stepping

**Decision**: Fixed-step accumulator with documented delta; scripted input frames drive headless tests.
**Rationale**: Reproducible output in Docker and stable behavior across frame rates.
**Alternatives considered**: Wall-clock-driven updates were rejected as nondeterministic.

## R-004: Capability injection

**Decision**: Browser page supplies real capabilities; headless harness supplies fakes through the same public injection surfaces.
**Rationale**: Shared code path between browser and tests; no core browser dependencies.
**Alternatives considered**: Separate headless implementation was rejected because it would not validate the same game code.

## R-005: Camera and rendering

**Decision**: Use an active camera with documented follow rule; world renderables use WORLD space, HUD uses SCREEN space.
**Rationale**: Demonstrates 006 projection and 010 space contracts without new camera behavior.
**Alternatives considered**: Fixed camera was rejected because camera support is an MVP requirement.

## R-006: Error handling

**Decision**: Fail fast with documented messages when required subsystems are absent; use fallback art/state when assets fail.
**Rationale**: Clear developer feedback and resilient example behavior.
**Alternatives considered**: Silent no-op was rejected as confusing.

## R-007: Test strategy

**Decision**: Headless integration harness captures state snapshots and render commands; import-boundary checks verify public-only usage; full Docker suite runs unchanged.
**Rationale**: SC-002 through SC-005 require deterministic, dependency-free validation.
