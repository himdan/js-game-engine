# Feature Specification: Asset Loaders

**Feature Branch**: `016-asset-loaders`
**Created**: 2026-12-03
**Status**: Draft
**Input**: User description: "Add loader adapters for image, audio descriptor, and JSON through injected platform capabilities (no network/DOM in core), caching policy, loading progress snapshots, dependency registration/resolution, stable AssetError codes/diagnostics; preserve 007 opaque handles and state machine."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Load Assets Through Injected Capabilities (Priority: P1)

A developer registers loader adapters for images, audio descriptors, and JSON that use platform capabilities injected by the host (browser or test fake). Core code never touches DOM or network APIs, and 007 opaque handles plus state machine remain unchanged.

**Why this priority**: Reusable asset loading is required for sprites, audio, and the MVP game, while the engine core must stay platform-independent.

**Independent Test**: Inject fake capabilities, load each asset kind, and verify handle/state transitions, payload delivery, and absence of DOM/network references in core.

**Acceptance Scenarios**:

1. **Given** a registered image loader and fake image capability, **When** load is requested, **Then** a 007 handle is returned and the asset transitions through documented states to `LOADED`.
2. **Given** a JSON loader and fake text capability, **When** load succeeds, **Then** parsed data is available through 007 read APIs.
3. **Given** an audio descriptor loader, **When** resolved through an injected audio capability, **Then** the descriptor is stored without core Web Audio/DOM coupling.
4. **Given** no registered loader or capability, **When** load is requested, **Then** rejection is atomic with a stable `AssetError`.

---

### User Story 2 - Caching, Progress, and Dependency Resolution (Priority: P1)

A developer benefits from a documented caching policy (reuse loaded assets, de-duplicate in-flight loads), reads frozen loading progress snapshots, and registers asset dependencies so loads resolve in a deterministic order.

**Why this priority**: Efficient resource management and predictable loading order are Phase 6 requirements.

**Independent Test**: Request duplicate loads, observe progress snapshots, register dependency graphs including cycles, and verify caching and resolution behavior.

**Acceptance Scenarios**:

1. **Given** a cached loaded asset, **When** the same key is requested, **Then** the same 007 handle/state is reused and no second capability call occurs.
2. **Given** an in-flight load, **When** the same key is requested again, **Then** the caller observes the same loading state and only one capability call is made.
3. **Given** registered dependencies, **When** a parent asset loads, **Then** dependencies are resolved first in documented order and progress snapshots reflect the sequence.
4. **Given** a dependency cycle or missing dependency, **When** resolution is attempted, **Then** rejection is atomic with stable error codes and no partial state commit.

---

### User Story 3 - Diagnostics, Errors, and Compatibility (Priority: P2)

A developer reads frozen asset diagnostics, handles load failures deterministically, and verifies that 007 contracts remain unchanged except for additive loader/progress surfaces.

**Why this priority**: Stable observability and backward compatibility are required for later editor and production packaging features.

**Independent Test**: Trigger success/failure paths, verify diagnostics freeze and stable codes, run 007 suites unchanged, and inspect public exports.

**Acceptance Scenarios**:

1. **Given** a failed load, **When** diagnostics are read, **Then** frozen failure records expose stable code/phase/key and asset state is unchanged.
2. **Given** repeated diagnostics reads, **When** performed 10,000 times, **Then** snapshots are frozen and no loader state changes.
3. **Given** 007 suites, **When** run, **Then** they pass unchanged and public exports are additive only.

### Edge Cases

- **Cache key**: cache keys are trimmed non-empty strings derived from asset identity; duplicate keys de-duplicate across kinds unless documented otherwise.
- **Unload/reload**: unloading removes the cache entry; a later load performs a fresh capability call.
- **Partial JSON**: invalid JSON rejects with a stable parse error and asset remains in `FAILED` state per 007.
- **Image decode failure**: capability rejection maps to `LOAD_FAILED` with details; no handle state corruption.
- **Audio descriptor shape**: descriptors are validated structurally; no audio decoding in core.
- **Dependency cycles**: detect and reject atomically before any load begins.
- **Capability mismatch**: loader requiring an absent capability rejects with `CAPABILITY_UNAVAILABLE`.
- **Zero-delta progress**: progress snapshots are a snapshot of counts, not timers; no wall-clock fields.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide loader adapters for image, audio descriptor, and JSON through injected platform capabilities.
- **FR-002**: Core MUST NOT reference DOM, `fetch`, `XMLHttpRequest`, `Audio`, or network APIs; capability injection is the only platform boundary.
- **FR-003**: System MUST preserve 007 opaque handles, asset states, and public read APIs.
- **FR-004**: System MUST implement a documented caching policy for loaded and in-flight assets keyed by trimmed non-empty identity strings.
- **FR-005**: System MUST expose frozen loading progress snapshots with queued/in-flight/loaded/failed counts and deterministic operation ordering.
- **FR-006**: System MUST support dependency registration and resolution with atomic cycle/missing-dependency rejection.
- **FR-007**: System MUST expose frozen, bounded diagnostics and stable `AssetError` codes with `code`, `message`, `details`, `phase`, and `field`.
- **FR-008**: Failed/invalid loads MUST reject atomically and follow the 007 state machine without partial state changes.
- **FR-009**: System MUST keep `engine.info` unchanged and add only documented public exports.
- **FR-010**: System MUST add no runtime dependencies and MUST be testable headlessly with fake capabilities in Docker.

### Key Entities *(include if feature involves data)*

- **LoaderAdapter**: Kind-specific adapter registered against one or more capability names.
- **PlatformCapability**: Injected function/object providing an external operation (image decode, text read, audio resource resolution).
- **CacheEntry**: Key → handle/state/in-flight record with documented lifetime.
- **ProgressSnapshot (frozen)**: Counts and ordered asset keys/states.
- **DependencyGraph**: Registered asset-to-dependency relationships with deterministic resolution order.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All three loader kinds succeed against fake capabilities with 100% correct 007 state transitions in tests.
- **SC-002**: Duplicate requests result in exactly one capability invocation per cache key.
- **SC-003**: Dependency order is deterministic and 100% of cycles/missing dependencies reject atomically.
- **SC-004**: Progress and diagnostics snapshots remain frozen across 10,000 reads with no state mutation.
- **SC-005**: 007 suites pass unchanged, core contains zero DOM/network references, and no runtime dependencies are added.
- **SC-006**: All validation completes in Docker-only test runs.

## Assumptions

- Capabilities are provided by the host at runtime; core defines only contracts and validation.
- Audio descriptors are plain data; actual Web Audio playback belongs to 018.
- Cache policy is manager-scoped and in-memory; persistence is out of scope.
- Dependency resolution is topological with deterministic tie-break by registration order.

## Scope

**In scope**: Adapter registry, three loader adapters, capability contract, caching, progress snapshots, dependency graph, errors/diagnostics, exports, tests.

**Out of scope**: Network stack implementation, DOM/browser glue, Web Audio playback, image manipulation, streaming, compression, and persistence.
