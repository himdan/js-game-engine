# Feature Specification: Rendering Extensions

**Feature Branch**: `013-rendering-extensions`
**Created**: 2026-12-03
**Status**: Draft
**Input**: User description: "Extend 010 renderables with opacity (0..1), scaleX/scaleY (>0), rotation (radians), and new SPRITE type with source + frameX/frameY/frameWidth/frameHeight; update validation, snapshots, draw commands, Canvas2DRenderer, tests; preserve 010 contracts; additive defaults must keep existing snapshots stable where possible."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Extended Visual Properties on Existing Renderables (Priority: P1)

A developer assigns opacity, uniform or non-uniform scale, and rotation to existing renderable types (RECTANGLE, CIRCLE, IMAGE, TEXT) and observes deterministic, frame-consistent drawing behavior that preserves 010 defaults for legacy definitions.

**Why this priority**: Visual transforms and transparency are required for practical 2D scenes and must be stable before adding a new sprite type.

**Independent Test**: Register renderables with default and explicit extended fields, render through a fake or canvas backend, and verify validation bounds, snapshot stability, draw command shapes, and deterministic ordering/eligibility unchanged from 010.

**Acceptance Scenarios**:

1. **Given** a 010-style definition without extended fields, **When** registered, **Then** defaults apply (`opacity` 1, `scaleX` 1, `scaleY` 1, `rotation` 0) and existing 010 snapshot behavior remains valid.
2. **Given** extended fields within bounds, **When** registered or updated, **Then** snapshots are frozen and include the documented extended fields.
3. **Given** out-of-range or non-finite extended fields, **When** submitted, **Then** rejection is atomic with stable `RenderError` codes and fields.
4. **Given** rotation in radians, **When** a WORLD renderable is drawn, **Then** the existing 006 camera projection remains the base transform and renderable rotation is applied as documented (local rotation around the renderable anchor/origin rule in contracts).

---

### User Story 2 - SPRITE Renderable with Frame Sub-rectangle (Priority: P1)

A developer registers a `SPRITE` renderable that references an image source and a frame sub-rectangle (`frameX`, `frameY`, `frameWidth`, `frameHeight`) and renders it deterministically with the same camera, ordering, and eligibility rules as other renderables.

**Why this priority**: Sprites are the primary 2D asset primitive for animated or tiled sheets; adding SPRITE now avoids a later breaking redesign.

**Independent Test**: Register SPRITE definitions with valid/invalid frame fields, verify validation and skip semantics for unresolved sources, and confirm draw command/frame arguments reach the backend.

**Acceptance Scenarios**:

1. **Given** a valid SPRITE definition, **When** registered, **Then** snapshot includes sprite fields and defaults for extended visual properties.
2. **Given** an invalid frame rectangle (non-finite, zero, or negative), **When** submitted, **Then** rejection is atomic with stable field-level errors.
3. **Given** an unresolved but valid image source for SPRITE, **When** rendered, **Then** the renderable is skipped and counted in `skippedLastFrame` per 010 semantics.

---

### User Story 3 - Compatibility, Diagnostics, and Public Surface (Priority: P2)

A developer upgrades without changing existing 010 renderable definitions and receives documented additive exports and unchanged error/diagnostics structure except for new documented fields.

**Why this priority**: The rendering subsystem is consumed by later features; breaking 010 contracts would cascade risk.

**Independent Test**: Run existing 010-style tests unchanged where applicable, verify additive fields appear in snapshots/commands, and confirm no runtime dependencies added.

**Acceptance Scenarios**:

1. **Given** existing 010 tests and definitions, **When** executed against the extended manager, **Then** behavior is preserved by additive defaults.
2. **Given** public exports, **When** inspected, **Then** `RenderableType` includes `SPRITE` and documented new symbols are exported without removing existing ones.
3. **Given** diagnostics reads, **When** performed repeatedly, **Then** snapshots remain frozen and observational.

### Edge Cases

- **Opacity bounds**: `opacity` must be a finite number in `[0, 1]`; `NaN` and `Infinity` are rejected.
- **Scale bounds**: `scaleX` and `scaleY` must be finite numbers greater than `0`.
- **Rotation units**: rotation is in radians; no degree conversion is performed.
- **TEXT/SCALE**: scale applies to the renderable transform as documented; font size is not implicitly rescaled beyond backend behavior defined in contracts.
- **IMAGE vs SPRITE source**: SPRITE uses the same `ImageSource` union rules as 010 `IMAGE` for validity and skip behavior.
- **Frame outside asset bounds**: not validated against pixel dimensions in core; backend behavior is unspecified beyond documented draw command forwarding.
- **Zero-size frames**: rejected at validation (non-positive).
- **Order/space**: rotation/scale do not change `layer`/`zIndex`/stable insertion ordering rules.
- **Patch immutability**: `id`, `name`, `owner`, `type` remain immutable; extended fields are mutable where type-appropriate.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST add optional extended fields `opacity` (default 1, finite in `[0,1]`), `scaleX` (default 1, finite > 0), `scaleY` (default 1, finite > 0), and `rotation` (default 0, finite radians) to renderable definitions and snapshots where applicable.
- **FR-002**: System MUST validate extended fields atomically and reject invalid values with stable `RenderError` codes/fields consistent with 010 contracts.
- **FR-003**: System MUST add `RenderableType.SPRITE` with required fields `source`, `frameX`, `frameY`, `frameWidth`, `frameHeight` and the same `ImageSource` validation and draw-time skip semantics as 010 `IMAGE`.
- **FR-004**: System MUST extend frozen snapshots to include extended visual fields and sprite frame fields in documented order.
- **FR-005**: System MUST extend draw commands and `Canvas2DRenderer` primitive behavior to apply opacity, scale, rotation, and sprite source/frame arguments deterministically.
- **FR-006**: System MUST preserve 010 ordering, eligibility, camera projection base rules, and diagnostic semantics; additive defaults MUST keep existing 010 renderables behavior unchanged.
- **FR-007**: System MUST keep `engine.info` unchanged and expose no new diagnostics fields outside documented render diagnostics surfaces.
- **FR-008**: System MUST add no runtime dependencies and MUST be testable in Docker-only `node:test` runs.
- **FR-009**: System MUST update public exports to include `SPRITE` and any new documented types/validators without breaking existing exports.
- **FR-010**: Patch semantics MUST follow 010 rules: immutable identity fields unchanged; unknown fields rejected; extended fields mutable when type-appropriate.

### Key Entities *(include if feature involves data)*

- **Extended Renderable**: 010 renderable plus `opacity`, `scaleX`, `scaleY`, `rotation`.
- **Sprite Renderable**: `SPRITE` type with image `source` and frame rectangle.
- **RenderCommand (extended)**: Backend command carrying opacity, scale, rotation, and sprite frame metadata.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of existing 010 renderable definitions render identically when extended fields are omitted (default behavior).
- **SC-002**: Invalid extended fields and invalid sprite frame rectangles are rejected atomically with 100% documented stable error behavior in tests.
- **SC-003**: SPRITE renderables draw with correct frame sub-rectangle and honor opacity/scale/rotation in deterministic backend command assertions.
- **SC-004**: All existing 010 rendering tests and new extension tests pass in Docker-only validation with zero runtime dependencies.
- **SC-005**: Diagnostics and ordering behavior remain unchanged for 010 renderable types under extension.

## Assumptions

- Rotation anchor is the renderable's local origin/position rule documented in contracts (consistent with existing transform expectations).
- Scale is applied to the rendered size/primitive dimensions as defined in contracts; backend uses `Canvas2D` transform stack semantics.
- Sprite frame validation is structural (finite, positive) only; out-of-bounds clipping against source is backend-defined but must not crash core.
- `TEXT` extended styling remains limited to the existing 010 style fields plus transforms unless later specified.

## Scope

**In scope**: `src/render/*`, `src/renderer/*`, `src/errors/*` (if needed), `src/index.js`, tests, and docs under `specs/013-rendering-extensions/`.

**Out of scope**: Animation state machines (019), new backends (WebGL/WebGPU), shader/post-processing, 9-slice rendering, texture atlases beyond manual frame rectangles, and runtime asset resizing.