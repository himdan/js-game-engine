# Implementation Plan: Asset Loaders

**Branch**: `016-asset-loaders` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/016-asset-loaders/spec.md`

## Summary

Add image, audio descriptor, and JSON loader adapters that operate only through injected platform capabilities. Preserve 007 opaque handles and asset state machine while adding a documented cache policy, frozen progress snapshots, dependency registration/resolution, stable `AssetError` codes, and frozen diagnostics. No DOM or network access enters core.

## Technical Context

**Language/Version**: Native JavaScript ES modules; zero runtime dependencies.
**Primary Dependencies**: None; `node:test` in tests only.
**Storage**: In-memory adapter registry, cache, dependency graph, progress/diagnostics; no persistence.
**Testing**: Docker Compose `engine-tests`; 007 suites must pass unchanged.
**Performance Goals**: One capability call per unique cache key; deterministic dependency resolution.
**Constraints**: No DOM/network in core; atomic validation; frozen snapshots; Docker-only validation; additive exports.
**Scale/Scope**: Three loader kinds; manager-scoped cache; topological dependency graph; frozen observability.

## Constitution Check

| Principle / Constraint | Assessment | Evidence |
|---|---|---|
| Native Web Technologies First | PASS | ES modules; platform boundary via injected capabilities. |
| Separation of Concerns | PASS | Core loaders never reference browser APIs. |
| Extensibility | PASS | Adapter/capability registry is additive. |
| Resource Efficiency | PASS | Cache and in-flight de-duplication. |
| Testability | PASS | Fake capabilities and deterministic snapshots. |
| API Stability | PASS | 007 handles/state machine unchanged; `engine.info` untouched. |
| ADR Governance | PASS | Record in `docs/adr/0016-asset-loaders.md` when implemented. |

**Gate result**: PASS.

## Project Structure

```text
specs/016-asset-loaders/
├── plan.md, spec.md, research.md, data-model.md, quickstart.md, tasks.md
├── checklists/requirements.md
└── contracts/
    ├── loader-api.md
    ├── platform-capabilities.md
    ├── diagnostics.md
    └── errors.md
src/
├── asset/
│   ├── config.js               # Kinds, states, cache defaults
│   ├── LoaderRegistry.js       # Kind/capability adapter registry
│   ├── loaders/
│   │   ├── image.js
│   │   ├── audio-descriptor.js
│   │   └── json.js
│   ├── AssetCache.js           # Loaded/in-flight entries by key
│   ├── DependencyGraph.js      # Registration and topological resolution
│   ├── AssetProgress.js        # Frozen progress snapshots
│   ├── AssetDiagnostics.js     # Frozen diagnostics builder
│   └── AssetLoaderManager.js   # Orchestration and engine integration
├── errors/AssetError.js
├── engine/Engine.js            # Inject capabilities; expose loader manager additively
└── index.js                    # Additive exports
tests/
├── fakes/asset-capabilities.js
├── unit/asset-loaders.test.js, asset-dependencies.test.js, asset-errors.test.js, diagnostics-asset.test.js
└── integration/asset-engine.test.js, asset-soak.test.js
```

## Phased Implementation

1. **Setup**: Align documents; baseline 007 suites in Docker.
2. **Foundational**: Add kinds/states/defaults, `AssetError`, capability contracts, registry/cache/graph/progress/diagnostics scaffolding, fakes, exports.
3. **US1**: Tests first, then three adapters and orchestrated loading through capabilities.
4. **US2**: Tests first, then cache de-duplication, progress snapshots, dependency resolution and atomic cycle/missing rejection.
5. **US3**: Tests first, then diagnostics/errors hardening, 007 compatibility, soak, and export verification.
6. **Polish**: Docs, ADR, full Docker validation, zero-dep check.

## Validation Strategy

- Targeted commands in [quickstart.md](./quickstart.md).
- Full validation: `docker compose run --rm engine-tests npm test`.
- Run 007 suites unchanged; verify handle identity and state machine transitions.
- Grep `src/` for DOM/network identifiers and confirm zero matches.
- `npm run lint` for syntax/whitespace; no host npm install.

## Compatibility Notes

- Loader manager is additive; assets created by 007 APIs remain valid.
- Existing 007 names/handles/state reads unchanged; progress/diagnostics are separate surfaces.
- `engine.info` unchanged.
- Capability injection is explicit; no global browser assumptions.
