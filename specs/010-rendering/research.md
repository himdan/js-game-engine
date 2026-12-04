# Research: Rendering

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## R-001: Extend existing renderer abstraction, add RenderManager

**Decision**: Keep `Renderer`/`Canvas2DRenderer` as backend primitives and add a manager-owned `RenderManager` for renderable registry, eligibility, ordering, validation, camera-aware planning, and diagnostics. Engine continues to own backend lifecycle and calls into the render manager during frame render.

**Rationale**: Existing engine already has a renderer backend and hooks. A manager fits the established subsystem pattern (Scene/Entity/Transform/Camera/Asset/Physics) and keeps backend-independent state separate from Canvas calls. Constitution Principles 2 and 4 require separation and backend independence.

**Alternatives considered**: Putting all renderable logic into `Canvas2DRenderer` was rejected because it couples state/ordering to Canvas. Requiring users to only use `setRenderHook` was rejected because it provides no reusable renderable contract.

## R-002: Frame sequencing and hook compatibility

**Decision**: Preserve the existing GameLoop sequence: input, timing, update, scenes.update, render phase. In render phase: `renderer.beginFrame(background)`, `scenes.render()`, render manager draw when attached/active, engine render hook, `renderer.endFrame()`. The manager draws after scene render and before the engine hook so the hook can overlay/debug. Existing behavior remains unchanged when no manager is attached.

**Rationale**: Existing demos and scene contracts rely on `scenes.render()` and `setRenderHook`. Preserving order avoids regressions (SC-005). A single documented insertion point makes rendering deterministic.

**Alternatives considered**: Replacing hooks/scenes.render with manager-only rendering was rejected as breaking. Drawing the manager before scene render was rejected because scene render currently acts as the primary draw path.

## R-003: Renderable model and primitive scope

**Decision**: First increment supports `RECTANGLE`, `CIRCLE`, `IMAGE`, and `TEXT`. Common fields are `id` (manager-assigned, monotonic, never reused), optional `name` (trimmed, non-empty, unique among live renderables), opaque `owner`, `type`, `space`, `layer`, `zIndex`, `visible`, `x`, and `y`. Renderables are manager-owned records; snapshots are frozen.

**Rationale**: Covers basic 2D needs without over-scoping. Deterministic ordering needs explicit `layer`/`zIndex`. World/screen split supports camera-aware rendering and UI overlays.

**Alternatives considered**: Arbitrary callback renderables were rejected because backend-agnostic command capture/testing becomes harder. Full sprite atlas/animation was deferred to future features.

## R-004: Draw ordering and eligibility

**Decision**: Eligible renderables sort by `layer` ascending, then `zIndex` ascending, then stable registration order ascending. Eligibility is limited to live, visible, drawable renderables. There is no viewport/frustum culling in this increment. Invisible renderables are excluded from both `drawnLastFrame` and `skippedLastFrame`; a live visible `IMAGE` with an unresolved source is eligible but skipped and counted in `skippedLastFrame`.

**Rationale**: Deterministic ordering is required by FR-005/SC-001. A stable tie-break avoids flicker. Defining eligibility removes the earlier culling ambiguity.

**Alternatives considered**: `zIndex` only was rejected because layers are clearer for UI/world separation. Unstable sort and implicit culling were rejected because they make tests non-deterministic.

## R-005: Camera integration and projection authority

**Decision**: RenderManager consumes an optional camera manager/state reference observationally. `WORLD` renderables reuse the exact 006 projection rule: `offset = rotate(-r, P - C)` and `screen = { x: w / 2 + z * offset.x, y: h / 2 + z * offset.y }`, where `C` is camera center, `r` rotation, `z` positive zoom, and `{w,h}` the viewport. Width/height/radius are scaled by `z`; renderable rotation is out of scope. With no active camera, projection is identity: screen point equals world point and scale is `1`. `SCREEN` renderables ignore camera state.

**Rationale**: FR-007/FR-008 require camera-aware drawing; 006 already defines the only projection authority. Reusing it prevents a second, divergent math implementation.

**Alternatives considered**: A separate rendering projection formula was rejected as duplicate authority. Requiring a camera for all rendering was rejected because existing demos work without one.

## R-006: Image/sprite source integration

**Decision**: A valid `IMAGE` source is exactly one of: an `Asset` handle owned by the attached asset manager, a positive integer asset id, or a trimmed non-empty asset name. Invalid shapes reject at submission/update with `INVALID_RENDERABLE_VALUE` and `field: "source"`. A valid reference that cannot be resolved, is unloaded, released, or destroyed at draw time is skipped and counted in `skippedLastFrame` diagnostics. A string name resolves by matching the active asset state name; ambiguity is impossible because asset names are unique in 007.

**Rationale**: AssetManager already owns assets and validates handle/id targets. Restricting source shapes makes validation testable; separating shape validation from draw-time availability keeps frames resilient.

**Alternatives considered**: Accepting arbitrary image-like source objects was rejected because it is underspecified and backend-coupled. Throwing per missing asset during a frame was rejected due to runtime fragility.

## R-007: Diagnostics and errors

**Decision**: Add `RenderError` and `RENDER_ERROR_CODES` with stable fields `code`, `message`, `details`, `phase`, `field`. Diagnostics snapshot is frozen: `state`, `renderableCount`, `renderableIds`, `drawnLastFrame`, `skippedLastFrame`, `lastOperation`, `lastFailure`. Reads are observational and cached until observable change. `engine.info` unchanged.

**Rationale**: Matches established error/diagnostics pattern and FR-010/FR-015.

**Alternatives considered**: Reusing generic `EngineError` was rejected for subsystem clarity.

## R-008: Lifecycle and engine integration

**Decision**: `RenderManager` states are `DETACHED`, `ACTIVE`, `SUSPENDED`, `DISPOSED`. `engine.attachRender(manager)` is allowed once while the engine is `CREATED`. Lifecycle mapping: initialize/attach → `attach()`, start/resume → `resume()`, pause/stop/hidden → `suspend()`, dispose → `dispose()` once before renderer disposal. Manager disposal releases renderable records and caches; diagnostics remain readable.

**Rationale**: Aligns with the existing subsystem lifecycle pattern. Disposing the manager before the renderer ensures backend resources are still available for cleanup if needed.

**Alternatives considered**: No manager, only backend hooks, was rejected as insufficient for FR-004 through FR-010.

## R-009: Validation and atomicity

**Decision**: Invalid definitions and patches are rejected, never silently ignored. All public mutating operations validate before mutation. Invalid values reject with stable `RenderError`; no partial registry/cache mutation. Unknown or immutable patch fields reject with `INVALID_PATCH_FIELD`. Invalid source shape rejects with `INVALID_RENDERABLE_VALUE` and `field: "source"`.

**Rationale**: FR-009/SC-003 require stable, atomic rejection and remove the prior “ignore or reject” ambiguity.

**Alternatives considered**: Best-effort coercion and silent ignoring were rejected as ambiguous and untestable.

## R-010: Test strategy

**Decision**: Use fake renderer capturing begin/end/draw/resize/dispose calls and fake camera/asset managers/fixtures. Unit tests cover validation, ordering, eligibility, camera projection, diagnostics, errors, duplicate names, patch semantics, and resize validation. Integration covers engine lifecycle, hook ordering, camera-aware rendering, and asset-backed images. Soak covers many renderables/frames/reads.

**Rationale**: FR-014/SC-004/SC-005/SC-006.

**Alternatives considered**: Snapshotting real canvas pixels in Node was rejected as brittle in headless Docker without a browser canvas implementation. Command capture is deterministic.

## R-011: Names, targets, and return shapes

**Decision**: Targets are a positive integer id or a trimmed non-empty live name. `register`, `getState`, and `update` return a frozen `RenderableSnapshot`. `release` returns `null`, frees the name immediately, and retires the id. A released name may be reused by a later registration; an id is never reused.

**Rationale**: Resolves the earlier duplicate-name and return-shape ambiguity while preserving opaque-owner behavior and manager-owned identities.

**Alternatives considered**: Returning opaque renderable handles was rejected because it adds a new public entity without a requirement. Permanent name retirement was rejected because names are only specified as unique among live renderables.

## R-012: Resize validation

**Decision**: Engine and backend resize paths require finite positive width/height. Non-finite, zero, or negative values reject atomically with `INVALID_RESIZE_VALUE`, `phase: "resize"`, and `field: "width"` or `"height"`. Existing dimensions remain unchanged on rejection.

**Rationale**: Resolves the zero/negative resize edge case and keeps engine state consistent with SC-003.

**Alternatives considered**: Coercing invalid dimensions was rejected because it hides caller errors. Partial resize was rejected because it corrupts viewport state.

## R-013: Style defaults and validation

**Decision**: `RECTANGLE`/`CIRCLE` default to `fill: "#000000"`, `stroke: null`, `lineWidth: 1`; at least one of `fill`/`stroke` must be non-null. `TEXT` defaults to `font: "10px sans-serif"`, `color: "#000000"`, `align: "left"`, `baseline: "alphabetic"`, `maxWidth: null`. Colors and fonts are trimmed non-empty strings; `lineWidth` and non-null `maxWidth` are finite and positive.

**Rationale**: Constitution Principle 8 requires documented defaults; explicit defaults make draw commands deterministic across backends.

**Alternatives considered**: Leaving defaults to the Canvas backend was rejected because it leaks browser-specific behavior into the contract.

## R-014: Backend primitive draw contract

**Decision**: `Renderer` gains primitive methods `drawRectangle(command)`, `drawCircle(command)`, `drawImage(command)`, and `drawText(command)`. Each command is a frozen screen-space object. No alternative `drawCommand` dispatch is part of this increment. Existing `initialize`, `resize`, `beginFrame`, `endFrame`, and `dispose` remain.

**Rationale**: Matches the test strategy and command capture; future backends can implement the same primitives.

**Alternatives considered**: Generic `drawCommand` was rejected because it adds a second dispatch layer without a requirement.

## R-015: Patch semantics

**Decision**: Update patches may change `space`, `layer`, `zIndex`, `visible`, `x`, `y`, and type-specific fields. Immutable fields are `id`, `name`, `owner`, and `type`. Unknown fields reject with `INVALID_PATCH_FIELD`. Only `stroke`, `fill`, and `maxWidth` accept `null`; other fields reject `null` with `INVALID_RENDERABLE_VALUE`. A successful patch returns a new frozen snapshot and leaves earlier snapshots unchanged.

**Rationale**: FR-018 requires atomic, documented patch behavior; immutable identity fields protect registry consistency.

**Alternatives considered**: Allowing type changes via patch was rejected because it would invalidate type-specific required fields and ordering assumptions.

## R-016: Camera-unavailable behavior

**Decision**: If the active camera is disposed or cleared between frames, `WORLD` renderables use the identity fallback for that frame and continue rendering. No camera mutation occurs. A `SCREEN` renderable is unaffected by camera availability.

**Rationale**: Resolves the active-camera-disposed edge case without failing the whole frame.

**Alternatives considered**: Skipping all `WORLD` renderables was rejected because spec requires no-camera fallback behavior.
