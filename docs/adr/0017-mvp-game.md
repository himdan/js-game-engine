# ADR 0017: MVP Game Example

## Status
Accepted

## Context
Roadmap feature 017 requires a playable 2D MVP demo proving the engine's public APIs (Engine, Scene, Entity/components, Transform, Input mapping semantics, Camera, Asset, Physics, Render) without changing core modules or adding runtime dependencies.

## Decision
- Implement the demo under `examples/mvp-game/` using only `src/index.js` public exports.
- Keep game rules deterministic: fixed delta (`1/60`), scripted input frames, stable entity ordering, no randomness/wall-clock in simulation.
- Use `AssetLoaderManager` with injected capabilities; browser adapters live in example code (`capabilities.js`), tests use fakes.
- Represent movement/collect/collision with public Transform/Physics/Render/Camera managers; capture render command snapshots from renderable state for deterministic assertions.
- Provide headless harness (`test-harness.js`) and integration tests for play flow, determinism, fallbacks, and import boundary.
- Do not add/modify core `src/` behavior or `engine.info`.

## Consequences
- The example validates public API integration and deterministic testability in Docker.
- Browser-specific concerns (DOM key events/image loading) are isolated to example adapters.
- The demo is intentionally small; no audio playback, networking, persistence, or advanced physics features.
