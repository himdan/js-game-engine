# Data Model: Rendering

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Research**: [research.md](./research.md)

## Overview

The rendering subsystem has two layers: backend primitives (`Renderer`/`Canvas2DRenderer`) and manager-owned renderable state (`RenderManager`). The manager owns validation, registry, eligibility, deterministic ordering, camera-aware draw planning, and diagnostics. The backend executes low-level draw commands from frozen frame plans. No persistence; no runtime dependencies.

## Enumerations

### RenderManagerState (frozen)

| Value | Meaning |
|---|---|
| `DETACHED` | Created, not attached to engine lifecycle |
| `ACTIVE` | Attached and eligible for frame rendering |
| `SUSPENDED` | Attached but paused/stopped/hidden; state retained |
| `DISPOSED` | Terminal; mutating ops rejected; diagnostics readable |

### RenderSpace (frozen)

| Value | Meaning |
|---|---|
| `WORLD` | Affected by active camera transform; identity fallback when no active camera |
| `SCREEN` | Drawn in viewport/screen coordinates; camera transform ignored |

### RenderableType (frozen)

| Value | Required fields |
|---|---|
| `RECTANGLE` | `x`, `y`, `width`, `height` |
| `CIRCLE` | `x`, `y`, `radius` |
| `IMAGE` | `x`, `y`, `width`, `height`, `source` |
| `TEXT` | `x`, `y`, `text` |

### RENDER_ERROR_CODES (frozen)

`INVALID_RENDERABLE`, `INVALID_RENDERABLE_VALUE`, `INVALID_PATCH_FIELD`, `INVALID_TARGET`, `UNKNOWN_RENDERABLE`, `RENDERABLE_RELEASED`, `RENDERABLE_DESTROYED`, `FOREIGN_RENDERABLE`, `DUPLICATE_RENDERABLE_NAME`, `INVALID_STATE`, `MANAGER_DISPOSED`, `INVALID_RESIZE_VALUE`, `BACKEND_FAILURE`.

## Entities

### Renderable record (internal)

| Field | Type | Rule |
|---|---|---|
| `id` | positive integer | Manager-assigned, monotonic, never reused; immutable |
| `name` | string or null | Optional; trimmed non-empty; unique among live renderables; immutable; freed on release |
| `owner` | opaque reference | Stored as-is; not deep-cloned; immutable |
| `type` | `RenderableType` | Required; immutable |
| `space` | `RenderSpace` | Default `WORLD`; mutable |
| `layer` | finite integer | Default `0`; mutable |
| `zIndex` | finite number | Default `0`; mutable |
| `visible` | boolean | Default `true`; mutable |
| `x` | finite number | Required position; mutable |
| `y` | finite number | Required position; mutable |
| `width` | finite number > 0 | Required for `RECTANGLE`/`IMAGE`; mutable |
| `height` | finite number > 0 | Required for `RECTANGLE`/`IMAGE`; mutable |
| `radius` | finite number > 0 | Required for `CIRCLE`; mutable |
| `text` | string | Required for `TEXT`; mutable |
| `source` | `ImageSource` | Required for `IMAGE`; mutable |
| `fill` | string or null | `RECTANGLE`/`CIRCLE`; default `#000000`; mutable |
| `stroke` | string or null | `RECTANGLE`/`CIRCLE`; default `null`; mutable |
| `lineWidth` | finite number > 0 | `RECTANGLE`/`CIRCLE`; default `1`; mutable |
| `font` | trimmed non-empty string | `TEXT`; default `10px sans-serif`; mutable |
| `color` | trimmed non-empty string | `TEXT`; default `#000000`; mutable |
| `align` | `left`, `center`, `right`, `start`, `end` | `TEXT`; default `left`; mutable |
| `baseline` | `top`, `hanging`, `middle`, `alphabetic`, `ideographic`, `bottom` | `TEXT`; default `alphabetic`; mutable |
| `maxWidth` | finite number > 0 or null | `TEXT`; default `null`; mutable |

At least one of `fill` and `stroke` must be non-null. Unknown fields are rejected atomically.

### ImageSource (union)

| Shape | Validation phase | Meaning |
|---|---|---|
| `Asset` handle | Submission/update | Opaque handle owned by the attached asset manager |
| positive integer | Submission/update | Asset identity resolved through the attached asset manager |
| trimmed non-empty string | Submission/update | Asset logical name resolved through the attached asset manager |

A valid but unloaded, missing, released, destroyed, or unresolvable reference is skipped at draw time and counted in `RenderDiagnosticsSnapshot.skippedLastFrame`. Invalid shapes reject at submission/update with `INVALID_RENDERABLE_VALUE` and `field: "source"`.

### RenderableSnapshot (frozen)

Common fields in stable order: `id`, `name`, `owner`, `type`, `space`, `layer`, `zIndex`, `visible`, `x`, `y`.

Type-specific fields in documented order:

- `RECTANGLE`: `width`, `height`, `fill`, `stroke`, `lineWidth`
- `CIRCLE`: `radius`, `fill`, `stroke`, `lineWidth`
- `IMAGE`: `width`, `height`, `source`
- `TEXT`: `text`, `font`, `color`, `align`, `baseline`, `maxWidth`

Manager-owned metadata is deeply frozen. `owner` and `source` references are stored as-is and are not deep-cloned. Earlier snapshots never change when a later update succeeds. A snapshot returned by `register`, `getState`, or `update` also carries non-enumerable manager-bound handle metadata, so it can be passed back as the target of `getState`, `update`, and `release`; handles from other managers reject with `FOREIGN_RENDERABLE`.

### RenderFramePlan (internal)

Per-frame deterministic list of eligible renderables after filtering and sorting. Each item carries the resolved space, ordering keys, and a pending draw command. Not publicly mutable; may be exposed only through diagnostics counts.

### RenderCommand (internal, frozen)

Screen-space draw instruction passed to a backend primitive. Common command fields are `kind` and `order`. Type-specific fields are:

- `rectangle`: `x`, `y`, `width`, `height`, `fill`, `stroke`, `lineWidth`
- `circle`: `x`, `y`, `radius`, `fill`, `stroke`, `lineWidth`
- `image`: `x`, `y`, `width`, `height`, `source`
- `text`: `x`, `y`, `text`, `font`, `color`, `align`, `baseline`, `maxWidth`

For `WORLD` commands, position is projected with the 006 camera formula and dimensions are multiplied by zoom. For `SCREEN` commands, position and dimensions are unchanged.

### RenderDiagnosticsSnapshot (frozen)

| Field | Type | Description |
|---|---|---|
| `state` | `RenderManagerState` | Manager lifecycle state |
| `renderableCount` | integer >= 0 | Active registered renderables |
| `renderableIds` | frozen integer[] | Ascending IDs |
| `drawnLastFrame` | integer >= 0 | Draw commands executed in the last completed render pass |
| `skippedLastFrame` | integer >= 0 | Eligible visible renderables not drawn because a valid `IMAGE` source was unresolved or unavailable; invisible renderables are excluded from both `drawnLastFrame` and `skippedLastFrame` |
| `lastOperation` | frozen object or null | Last public operation record: `{ sequence, operation, targetId, outcome, code, phase, field }` |
| `lastFailure` | frozen object or null | Last rejection/failure with the same stable record shape |

## Validation Rules

- All public mutating operations validate before mutation; rejected operations commit no state changes.
- IDs/targets must resolve to live manager-owned renderables unless the error contract specifies otherwise. A target is a positive integer id or a trimmed non-empty live name.
- Numeric fields must be finite; `width`, `height`, `radius`, `lineWidth`, and non-null `maxWidth` must be > 0.
- `layer` must be a finite integer; `zIndex` must be finite; `visible` must be boolean; `space`/`type` must be enum values.
- `name` must be trimmed, non-empty, unique among live renderables, and immutable; duplicate live names reject `DUPLICATE_RENDERABLE_NAME`.
- `source` for `IMAGE` must be a valid `ImageSource` shape; invalid shapes reject `INVALID_RENDERABLE_VALUE` with `field: "source"`.
- Patch fields may change mutable fields only; `id`, `name`, `owner`, and `type` are immutable; unknown fields reject `INVALID_PATCH_FIELD`.
- Only `fill`, `stroke`, and `maxWidth` accept `null`; other fields reject `null` with `INVALID_RENDERABLE_VALUE`.
- Resize width/height must be finite and > 0; invalid resize rejects `INVALID_RESIZE_VALUE` and leaves dimensions unchanged.
- Unknown option fields in definitions are rejected atomically.

## State Transitions

Manager: `DETACHED -> ACTIVE <-> SUSPENDED -> DISPOSED`; `DISPOSED` terminal. Repeated disposal idempotent.

Renderable: `REGISTERED`/`LIVE` -> `RELEASED` on release -> `DESTROYED` on manager disposal. Retired identities are never reused; a released name becomes available for reuse.

## Frame Sequence

```text
render phase:
  renderer.beginFrame(background)
  scenes.render()
  renderManager.renderFrame(context) / engine coordinates draw
    - build eligible list (live, visible, drawable)
    - no viewport/frustum culling
    - sort by layer, zIndex, stable registration order
    - resolve camera for WORLD items (identity fallback when absent)
    - build frozen draw commands
    - backend draw primitives
    - update drawn/skipped diagnostics
  engine render hook
  renderer.endFrame()
```

Invalid frame-time backend failures become stable runtime/render errors per engine contract. Invalid resize requests are rejected before any frame state changes.
