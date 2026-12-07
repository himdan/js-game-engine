# ADR 0016: Asset Loaders

## Status
Accepted

## Context
Roadmap feature 016 adds reusable loaders for image, audio descriptor, and JSON assets while keeping the core platform-independent. The existing 007 asset manager already owns opaque handles and a deterministic state machine; 016 must not break it.

## Decision
- Add `AssetLoaderManager` as an additive orchestration layer over 007 `AssetManager` handles/states.
- Loader adapters (`image`, `audio-descriptor`, `json`) declare required capability names and call only injected capability functions.
- Core contains no DOM/network/Web Audio APIs; hosts inject capabilities (fakes in tests).
- Manager-scoped cache dedupes loaded and in-flight requests by trimmed key; `unload` removes cache entry.
- Dependencies are registered per key and resolved topologically with deterministic ordering; cycles/missing deps reject atomically.
- Progress/diagnostics are frozen observational snapshots; failures use stable `AssetError` codes.
- `engine.info` and 007 public contracts remain unchanged.

## Consequences
- Hosts must provide platform capabilities; core stays testable in Docker with fakes.
- Audio is descriptor-only (no playback/decoding in core); playback is deferred to 018.
- Additive API surface (`AssetLoaderManager`, loader kinds/defaults, loader error codes) without runtime dependencies.
