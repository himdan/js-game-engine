# Research: Rendering Extensions

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## R-001: Transform order

**Decision**: Apply renderable rotation/scale after camera projection for WORLD items using the same local anchor rule as 010 (position is the renderable origin); for SCREEN items apply transforms in viewport space.
**Rationale**: Preserves the 006 camera formula as the single world-to-screen authority and keeps rotation predictable.
**Alternatives considered**: Pre-project rotation was rejected because it conflicts with existing WORLD behavior expectations.

## R-002: Opacity implementation

**Decision**: Apply `opacity` by backend `globalAlpha` (or equivalent) per draw command, clamped/validated to `[0,1]` at the API boundary.
**Rationale**: Deterministic and matches Canvas2D semantics; validation prevents invalid states.
**Alternatives considered**: Per-primitive style alpha strings were deferred to avoid expanding style grammar.

## R-003: Scale semantics

**Decision**: `scaleX`/`scaleY` multiply the rendered primitive dimensions (width/height/radius/text layout scale as documented); non-uniform scaling allowed.
**Rationale**: Matches common 2D needs and keeps contracts explicit.
**Alternatives considered**: Uniform scale-only API was rejected as too restrictive.

## R-004: SPRITE as a new type

**Decision**: Add `RenderableType.SPRITE` with `source`, `frameX`, `frameY`, `frameWidth`, `frameHeight`; reuse `ImageSource` rules and 010 skip diagnostics for unresolved sources.
**Rationale**: Minimal additive change to the existing IMAGE pipeline.
**Alternatives considered**: Reusing `IMAGE` with extra fields was rejected because it complicates validation and types.

## R-005: Frame validation

**Decision**: Require finite `frameX >= 0`, `frameY >= 0`, `frameWidth > 0`, and `frameHeight > 0`.
**Rationale**: Prevents nonsensical frames; backend may still clip against source bounds.
**Alternatives considered**: Allowing negative origins was rejected for portability.

## R-006: Snapshot backward compatibility

**Decision**: Add new fields with defaults so 010-shaped definitions produce extended snapshots that are a superset; document field order.
**Rationale**: Reduces breakage; callers that ignore unknown fields continue to work.
**Alternatives considered**: Versioned snapshot types were rejected as over-engineering.

## R-007: Testing approach

**Decision**: Extend unit tests for validation/math, extend renderer fake/capture tests for command fields, and add integration cases for SPRITE drawing; keep existing 010 suites passing.
**Rationale**: Deterministic command assertions fit the current test strategy.
**Alternatives considered**: Pixel snapshot tests were rejected for flakiness in headless Docker.
