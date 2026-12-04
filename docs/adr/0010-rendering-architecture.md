# ADR-0010: Rendering Architecture

**Status**: Accepted  
**Date**: 2026-12-01  
**Feature**: `specs/010-rendering`

## Context

The engine already owns renderer lifecycle through `Renderer`/`Canvas2DRenderer`, scene `onRender`, and `engine.setRenderHook`. Feature 010 must add reusable 2D rendering without replacing those contracts, adding runtime dependencies, coupling game logic to Canvas, or changing `engine.info`.

The refined specification requires deterministic frame order, renderable registration and ordering, camera-aware world/screen drawing, asset-backed images, atomic validation and patch semantics, frozen diagnostics, and stable errors. Earlier analysis also identified ambiguity around invalid input handling, draw eligibility/culling, image source shapes, resize validation, duplicate names, and backend draw dispatch.

## Decision

1. Add an optional `RenderManager` in `src/render/` that owns renderable records, validation, target/source resolution, eligibility, deterministic ordering, camera-aware draw planning, frozen snapshots, and diagnostics. Keep `Renderer` and `Canvas2DRenderer` as backend primitives in `src/renderer/`.
2. Preserve the existing frame sequence and insert manager drawing between `scenes.render()` and the engine render hook: `beginFrame(background)` → `scenes.render()` → `RenderManager` draw → engine render hook → `endFrame()`.
3. Extend the backend abstraction with explicit primitive methods `drawRectangle`, `drawCircle`, `drawImage`, and `drawText`, each receiving a frozen screen-space command. Do not add a generic `drawCommand` dispatch in this increment.
4. Define draw eligibility as live + visible + drawable with no viewport/frustum culling. Sort eligible renderables by `layer`, `zIndex`, then stable registration order.
5. Accept `IMAGE` sources only as owned asset handles, positive integer asset ids, or trimmed non-empty asset names. Invalid shapes reject atomically at submission/update; valid but unavailable references skip at draw time and increment `RenderDiagnosticsSnapshot.skippedLastFrame`.
6. Validate definitions and patches atomically. Patch fields are limited to documented mutable fields; `id`, `name`, `owner`, and `type` are immutable; unknown fields reject. Non-positive resize requests reject with `INVALID_RESIZE_VALUE` and retain existing dimensions.
7. Reuse the canonical 006 camera projection formula for `WORLD` renderables and use identity fallback when no active camera exists. `SCREEN` renderables ignore camera state.
8. Expose diagnostics only through `RenderManager.diagnostics` and `engine.render.diagnostics`; leave `engine.info` unchanged.

## Alternatives Considered

- **Put renderable state and ordering directly in `Canvas2DRenderer`.** Rejected: couples manager-owned state and deterministic ordering to one backend, violating rendering backend independence.
- **Rely only on existing scene render and `setRenderHook`.** Rejected: preserves compatibility but fails to provide a reusable, testable renderable contract.
- **Add a generic `drawCommand(command)` backend method.** Rejected: introduces a second dispatch layer without a requirement; explicit primitives are simpler to implement and capture in tests.
- **Implement viewport/frustum culling in 010.** Rejected: out of scope; eligibility is explicitly live + visible + drawable.
- **Accept arbitrary image-like source objects.** Rejected: underspecified, backend-coupled, and incompatible with deterministic validation.
- **Silently ignore invalid definitions or patches.** Rejected: ambiguous and untestable; atomic rejection with stable errors is required.
- **Use a separate rendering projection formula.** Rejected: duplicates authority and risks divergence from the 006 camera contract.

## Consequences

### Positive

- Game logic remains independent of Canvas APIs and future backends can implement the same primitive contract.
- Existing renderer, scene hook, render hook, and `engine.info` behavior remains compatible.
- Deterministic ordering and command capture make rendering testable in headless Docker without real canvas pixels.
- Atomic validation, explicit patch fields, and documented defaults improve developer experience and reduce ambiguous failure behavior.
- Camera projection has a single authority, reducing divergence from 006.

### Negative / Accepted Costs

- Adds a new module set and public API surface (`RenderManager`, enums, errors, diagnostics) that must be documented and maintained.
- True asset-backed images require an attached asset manager; otherwise valid handle/id/name shapes may be unresolved and skipped at draw time.
- Culling, batching, shaders, post-processing, 3D, lighting, and particles remain deferred to later increments.
- Backend implementers must implement four primitive draw methods instead of one generic dispatch method.
