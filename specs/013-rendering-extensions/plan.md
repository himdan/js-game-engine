# Implementation Plan: Rendering Extensions

**Branch**: `013-rendering-extensions` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/013-rendering-extensions/spec.md`

## Summary

Additive extension of the 010 rendering subsystem: extended visual properties (`opacity`, `scaleX`, `scaleY`, `rotation`) and a new `SPRITE` renderable with frame sub-rectangle fields. Update validation, frozen snapshots, draw commands, and `Canvas2DRenderer`. Defaults keep existing 010 hardware definitions and snapshots behaviorally stable.

## Technical Context

**Language/Version**: Native JavaScript ES modules; zero runtime dependencies.
**Primary Dependencies**: None; `node:test` in tests only.
**Storage**: In-memory renderable registry and frozen snapshots; no persistence.
**Testing**: Docker Compose `engine-tests`; existing 010 unit/integration suites plus extension tests.
**Performance Goals**: No measurable regression in frame planning; bounded per-command transform metadata.
**Constraints**: Preserve 010 contracts (`engine.info`, ordering, eligibility, camera projection, patch rules); atomic validation; Docker-only validation.
**Scale/Scope**: Five renderable types (`RECTANGLE`, `CIRCLE`, `IMAGE`, `TEXT`, `SPRITE`); additive extended fields; Canvas2D backend only.

## Constitution Check

| Principle / Constraint | Assessment | Evidence |
|---|---|---|
| Native Web Technologies First | PASS | ES modules; Canvas2D backend only. |
| Modularity / Backend Independence | PASS | Changes confined to render manager and backend primitives. |
| API Stability | PASS | Additive fields and type; 010 defaults preserved. |
| Performance | PASS | Per-command metadata; no new allocation per read. |
| Testability | PASS | Fake backend command capture and existing suites. |
| ADR Governance | PASS | Record decision in `docs/adr/0013-rendering-extensions.md` when implemented. |

**Gate result**: PASS.

## Project Structure

```text
specs/013-rendering-extensions/
├── plan.md, spec.md, research.md, data-model.md, quickstart.md, tasks.md
├── checklists/requirements.md
└── contracts/
    ├── renderables.md
    ├── rendering-api.md
    └── errors.md
src/
├── render/
│   ├── config.js              # SPRITE type, extended defaults
│   ├── RenderValidation.js    # Validate extended fields and sprite frames
│   ├── Renderable.js          # Extended snapshot builders
│   ├── RenderMath.js          # Transform metadata in frame plan
│   └── RenderManager.js       # Patch acceptance for new mutable fields
├── renderer/
│   ├── Renderer.js            # Documented extended command shape
│   └── Canvas2DRenderer.js    # Alpha/scale/rotation/sprite draw
├── errors/RenderError.js      # New codes if needed (documented)
└── index.js                   # SPRITE and validator exports
tests/
├── unit/render-validation.test.js, render-math.test.js, render.test.js, render-errors.test.js
└── integration/render-engine.test.js, render-camera.test.js
```

## Phased Implementation

1. **Setup**: Align documents; baseline Docker tests for existing 010 render suites.
2. **Foundational**: Add enums/defaults, validation helpers, extended snapshot fields, fake command capture updates, exports.
3. **US1**: Tests first, then extended field validation, snapshots, patch support, command metadata, backend application.
4. **US2**: Tests first, then SPRITE validation, snapshot fields, frame command metadata, backend sprite frame draw, skip diagnostics reuse.
5. **US3**: Tests first, then compatibility hardening, export verification, soak of observational diagnostics.
6. **Polish**: Docs/ADR/demo note; full Docker validation; zero-dependency check.

## Validation Strategy

- See [quickstart.md](./quickstart.md) for targeted commands.
- Full validation: `docker compose run --rm engine-tests npm test`.
- Run 010 render suites unchanged first; then new extension suites.
- Verify syntax with `npm run lint` and zero runtime dependency imports in `src/`.
- Compatibility assertions: 010-shaped definitions produce same ordering/eligibility/diagnostics; `engine.info` unchanged.

## Compatibility Notes

- Existing unnamed/named renderables, patch rules, and retired identities unchanged.
- `SPRITE` uses the 010 `ImageSource` union; a valid-but-unavailable source is skipped, not rejected.
- New fields are additive in snapshots/commands; older consumers ignoring them are unaffected.
- No viewport culling; no new lifecycle methods.
