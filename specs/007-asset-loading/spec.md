# Feature Specification: Asset Loading

**Feature Branch**: `007-asset-loading`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Basic asset loading for the 2D engine: asynchronous, dependency-free loading with explicit lifecycle, validation, diagnostics and disposal, without coupling assets to rendering, scenes, DOM or game logic."

## Clarifications

### Session 2026-11-30

- Q: How should a developer learn that an asset has finished loading or failed? → A: Read the asset’s state whenever convenient; completion only changes the recorded state.
- Q: When an asset state snapshot exposes a source reference or loaded result, should those values be frozen copies or remain the original caller-supplied references? → A: Freeze manager-owned metadata only; keep source and result as opaque caller-supplied references.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Register and Inspect Asset Requests (Priority: P1)

A game developer needs to declare reusable assets by a logical name and a source reference without immediately acquiring their contents. The asset layer stores an opaque request with a stable identity and deterministic default state, and lets the developer inspect it without starting work or requiring a browser surface.

**Why this priority**: Every later asset behavior depends on a request whose identity and defaults are reproducible and isolated from unrelated assets.

**Independent Test**: Register two assets, read their default states, confirm their identities appear in registration order, and verify that reading one asset never changes the other.

**Acceptance Scenarios**:

1. **Given** a new asset manager, **When** an asset request is registered, **Then** it receives a stable identity, a pending state, no result, no failure and no started work.
2. **Given** two asset requests in one manager, **When** they are registered, **Then** their identities are listed in registration order and their values remain isolated.
3. **Given** an already used logical name, **When** the same name is registered again, **Then** the request is rejected with a stable reason and no duplicate record appears.
4. **Given** an unknown, released or foreign asset target, **When** its state is read, **Then** the request is rejected with a stable reason and neither manager changes.
5. **Given** two managers, **When** an asset is registered or read in one, **Then** the other manager's records and identities are unchanged.

---

### User Story 2 - Acquire Assets Without Blocking (Priority: P1)

A game developer needs to request an asset and continue other engine work while acquisition completes. The asset layer records an observable in-progress state, then records either an opaque result or a failure when completion is delivered; the developer observes the outcome by reading the asset's state and never has to wait for completion in the same interaction step.

**Why this priority**: Non-blocking acquisition is the defining behavior of basic asset loading and prevents asset work from freezing the engine.

**Independent Test**: Register an asset, request loading, deliver a simulated completion, and verify that the request was observable as in-progress before settling and that earlier snapshots remain unchanged.

**Acceptance Scenarios**:

1. **Given** a pending asset, **When** loading is requested, **Then** the request is accepted immediately and the asset becomes observable as in-progress before any completion is delivered.
2. **Given** an in-progress asset, **When** a successful completion is delivered, **Then** its state becomes loaded and the supplied result is readable.
3. **Given** an in-progress asset, **When** a failed completion is delivered, **Then** its state becomes failed and the failure reason is readable.
4. **Given** an asset that has already been requested, **When** loading is requested again, **Then** the request is rejected with a stable reason and no duplicate work or record is created.
5. **Given** a released asset, **When** a late completion is delivered, **Then** it is ignored and no record is recreated.
6. **Given** unchanged asset state, **When** the state is read repeatedly, **Then** every returned snapshot is equivalent and observational.

---

### User Story 3 - Reject Invalid Asset Requests (Priority: P1)

A game developer needs precise feedback when an asset request or operation is invalid, so mistakes are found at the point of misuse and no asset is left partially registered, partially loaded or silently replaced.

**Why this priority**: A small, stable rejection vocabulary makes asset failures reproducible and keeps asset state intact across invalid input.

**Independent Test**: Submit empty identities, missing source references, duplicate names, invalid targets and invalid state transitions, and verify each rejection reports a stable code, message, phase and offending field while all asset values stay unchanged.

**Acceptance Scenarios**:

1. **Given** a request with an empty or blank logical name, **When** registration is attempted, **Then** it is rejected naming the offending field.
2. **Given** a request with a missing or empty source reference, **When** registration is attempted, **Then** it is rejected naming the offending field.
3. **Given** an unknown, released, disposal-destroyed or foreign asset target, **When** an operation targets it, **Then** the operation is rejected with a stable reason and no state changes.
4. **Given** an asset whose loading has already been requested or settled, **When** a new load request is attempted, **Then** it is rejected with a stable reason and no state changes.
5. **Given** a rejected operation, **When** diagnostics are inspected, **Then** the rejection code, message, phase and offending field are observable.
6. **Given** any rejection, **When** assets are read afterward, **Then** every record, result, failure and identity is exactly as it was before the attempt.

---

### User Story 4 - Release and Clean Up Assets Explicitly (Priority: P2)

A game developer needs to release an asset when it is no longer needed and must be able to dispose the whole manager without stale completions reviving records later.

**Why this priority**: Resource cleanup is required for a reusable engine foundation, and late asynchronous completions are a common source of stale asset state.

**Independent Test**: Register and load an asset, release it, deliver a late completion, then dispose the manager and verify that records are cleared, diagnostics remain readable and a repeated disposal does nothing extra.

**Acceptance Scenarios**:

1. **Given** a loaded asset, **When** it is released, **Then** its result is released, its record is retired with `released` set and its identity is not reused.
2. **Given** a pending or in-progress asset, **When** it is released, **Then** later completions are ignored and the record is not recreated.
3. **Given** an asset that has already been released, **When** release is attempted again, **Then** the attempt is rejected with a stable reason and no second release is recorded.
4. **Given** a manager with pending, in-progress, loaded and failed assets, **When** it is disposed, **Then** all records, results and failures are cleared, pending work is no longer tracked and later mutating operations other than a repeated disposal are rejected.
5. **Given** a disposed manager, **When** disposal is requested again, **Then** the repeated call is idempotent and records no second disposal.
6. **Given** a manager created after disposal, **When** it is used, **Then** it starts empty and accepts new asset registrations.

---

### User Story 5 - Integrate With Engine Lifecycle Without Coupling (Priority: P2)

A game developer needs an attached asset manager to follow engine lifecycle transitions without having its assets altered by frame, pause, visibility or scene activity, and needs the engine to dispose it exactly once.

**Why this priority**: Lifecycle neutrality prevents engine state changes from silently dropping or modifying asset data, while explicit disposal prevents duplicate cleanup.

**Independent Test**: Attach a manager in either attachment order, cycle through initialize, start, pause, resume, stop and visibility changes, verify asset snapshots stay equivalent, then dispose the engine and verify the manager was disposed once.

**Acceptance Scenarios**:

1. **Given** a manager attached before initialization, **When** the engine initializes and starts, **Then** the manager becomes active without changing any asset record.
2. **Given** an active manager, **When** the engine pauses, resumes, stops or changes visibility, **Then** asset states, results, failures and identities remain unchanged.
3. **Given** a suspended manager, **When** a developer reads an asset or diagnostics, **Then** the read is available and observational.
4. **Given** an engine with an attached manager, **When** the engine is disposed, **Then** the asset manager is disposed once and its diagnostics remain readable.
5. **Given** an engine without an asset manager, **When** its lifecycle is exercised, **Then** its behavior is unchanged from earlier increments.
6. **Given** any asset operation, **When** it is performed, **Then** it requires no rendering, scene, input, browser or game-specific component.

---

### User Story 6 - Observe Asset Diagnostics Without Mutation (Priority: P3)

A game developer needs to inspect asset activity for debugging and verification, including the latest successful operation and the latest rejection, without changing the data being inspected.

**Why this priority**: Observability makes asynchronous behavior assertable without instrumenting game code or depending on a browser surface.

**Independent Test**: Register, request, settle, fail and release assets, inspect diagnostics at each step, and verify the visible fields are frozen, correct and unchanged by the inspection itself.

**Acceptance Scenarios**:

1. **Given** assets with mixed states, **When** diagnostics are inspected, **Then** manager state, asset count, identities in registration order, the latest operation and the latest failure are visible.
2. **Given** a diagnostics snapshot, **When** it is inspected, **Then** all nested arrays and records remain frozen and unchanged after later asset activity.
3. **Given** repeated diagnostics reads over unchanged state, **When** they are compared, **Then** results are equivalent and no operation is appended.
4. **Given** a successful operation followed by a rejection, **When** diagnostics are inspected, **Then** the latest operation records the rejection and the latest failure retains the rejection details.
5. **Given** a disposed manager, **When** diagnostics are inspected, **Then** they report the disposed state, zero assets and an empty identity list while retaining the latest records.
6. **Given** diagnostics from another manager, **When** one manager changes, **Then** the other manager's diagnostics remain unchanged.

---

### Edge Cases

- A logical name must be non-empty after trimming; whitespace-only names must be rejected.
- A source reference must be present and non-empty; the asset layer must not assume a particular transport or file format.
- Source references and loaded results are not frozen or copied by the asset layer; callers retain responsibility for mutating them after delivery.
- The same logical name must not create two records in one manager; the same source may be used by different names unless explicitly excluded.
- Completion delivered for an unknown, released or already settled asset must be ignored without recreating a record; after manager disposal it rejects.
- A load request made after any previous load request must be rejected rather than restarting or duplicating work.
- Release must be safe for pending and in-progress assets as well as settled assets.
- Failure details must remain readable until the asset is released or its manager is disposed.
- Identity values must never be reused within a manager, including after release or disposal.
- Repeated state or diagnostics reads must not advance lifecycle state, change results or append operations.
- Engine pause, stop and visibility changes must not cancel, settle or alter asset work by themselves.
- A manager disposed while work is in progress must prevent late completions from mutating any record.
- All behavior must be verifiable with deterministic injected sources and completions, without a browser, wall-clock time, network access, rendering surface or game-specific code.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide an asset manager that registers asset requests independently of rendering, scenes, input, physics, audio, animation, user interface and game-specific behavior.
- **FR-002**: Each asset record MUST have a stable identity owned by exactly one asset manager, and that identity MUST NOT be reused within the manager.
- **FR-003**: A newly registered asset MUST have deterministic defaults: pending state, no result, no failure and no started work.
- **FR-004**: Registration MUST require a non-empty logical name and a present source reference, and MUST reject blank or missing values before creating a record.
- **FR-005**: Duplicate logical names within one manager MUST be rejected without changing existing records or registration order.
- **FR-006**: Asset identities MUST be observable in registration order and MUST remain stable after later operations.
- **FR-007**: Asset state snapshots MUST expose identity, logical name, source reference, state, result and failure information; manager-owned metadata MUST be frozen while source references and results MUST remain opaque caller-supplied references.
- **FR-008**: A load request MUST be accepted only for a pending asset and MUST make the asset observable as in-progress before completion is delivered.
- **FR-009**: A load request MUST NOT require completion in the same interaction step and MUST NOT block unrelated engine work.
- **FR-010**: A successful completion MUST move an in-progress asset to loaded and MUST make the supplied result readable.
- **FR-011**: A failed completion MUST move an in-progress asset to failed and MUST make the failure information readable.
- **FR-012**: Completion delivered for an unknown, released or already settled asset MUST be ignored without creating or altering a record; completion delivered after manager disposal MUST reject as specified in FR-024.
- **FR-013**: A repeated load request for an asset whose loading was already requested or settled MUST be rejected with a stable reason and MUST NOT create duplicate work.
- **FR-014**: Results and source references MUST remain opaque to the asset layer; the layer MUST NOT interpret, decode or render them.
- **FR-015**: Repeated asset state reads over unchanged state MUST return equivalent results and MUST NOT mutate any record.
- **FR-016**: Every returned asset state snapshot MUST remain unchanged after later manager-owned asset requests, completions, failures, releases or disposal; source references and results MUST remain opaque caller-supplied references.
- **FR-017**: Releasing an asset MUST remove it from active tracking, retire its record with `released` set, release any held result and prevent later completions from reviving it.
- **FR-018**: Releasing an unknown or already released asset MUST be rejected with a stable reason and MUST NOT record a second release; release after manager disposal MUST reject as specified in FR-024.
- **FR-019**: The asset manager MUST have explicit states `DETACHED`, `ACTIVE`, `SUSPENDED` and `DISPOSED`, with `DISPOSED` terminal.
- **FR-020**: Attaching a manager to an engine MUST map initialization, start and resume to active state, and pause, stop and hidden visibility to suspended state.
- **FR-021**: Engine lifecycle and visibility transitions MUST NOT create, destroy or alter asset records, states, results, failures or identities.
- **FR-022**: Asset reads and operations MUST remain available while the manager is suspended, subject only to asset state and target validity.
- **FR-023**: Engine disposal MUST dispose an attached asset manager once.
- **FR-024**: Disposing the manager MUST clear all records, results and failures, stop tracking pending and in-progress work, mark records destroyed, reject later mutating operations other than a repeated `dispose()` call, and keep that repeated call idempotent.
- **FR-025**: A fresh asset manager created after disposal MUST start empty and accept new registrations.
- **FR-026**: Invalid names, source references, targets and state transitions MUST be rejected with a stable code, readable message, operation phase and offending field.
- **FR-027**: A rejected operation MUST leave all asset records, results, failures and identities unchanged, while recording the rejection for diagnostics.
- **FR-028**: Diagnostics MUST expose manager state, asset count, identities in registration order, the latest operation and the latest failure without exposing mutable internals.
- **FR-029**: Diagnostics snapshots MUST be deeply frozen and MUST remain readable after disposal with disposed state, zero assets and an empty identity list.
- **FR-030**: Reading diagnostics MUST be observational and MUST NOT change asset state, results, failures, identities or recorded operations.
- **FR-031**: Successful registrations, load requests, completions, failures, releases, state-changing lifecycle transitions and rejections MUST be recorded as the latest operation; idempotent lifecycle calls and reads MUST NOT record operations; rejections MUST also be retained as the latest failure.
- **FR-032**: Successful identity reads, state reads and diagnostics reads MUST NOT alter the recorded operation sequence.
- **FR-033**: All asset behavior MUST be verifiable with deterministic injected sources and completions, without a browser, wall-clock time, network access, rendering surface or game-specific code.
- **FR-034**: The subsystem MUST add no runtime dependencies and MUST NOT require a new installation step for validation.
- **FR-035**: Completion and failure MUST be observable through asset state snapshots, and no separate completion delivery mechanism is part of this increment.

### Key Entities *(include if feature involves data)*

- **Asset**: An opaque registered request with a stable identity, logical name, source reference, state, result and failure information, owned by exactly one asset manager.
- **Asset Manager**: Owner that registers assets, accepts load requests, records completions and failures, releases assets, maps engine lifecycle, enforces validation and publishes diagnostics.
- **Source Reference**: An opaque developer-supplied locator for the asset, validated for presence but never interpreted by the asset layer.
- **Load Result**: An opaque value delivered on successful completion and released when its asset is released or its manager is disposed.
- **Asset State Snapshot**: An immutable view of one asset's manager-owned identity, name, state and failure metadata, with source and result values retained as opaque caller-supplied references.
- **Operation Record**: Observable record of the latest attempted mutation, transition or rejection with code, phase and field information.
- **Failure Record**: Observable record of the latest rejected operation retained for diagnostics.
- **Diagnostics Snapshot**: Immutable view of manager state, asset count, ordered identities, latest operation and latest failure.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of trials, each registered asset has a distinct stable identity and identities appear in registration order across at least 100 assets.
- **SC-002**: Across 1,000 registrations and state reads, 100% of unchanged fields and untouched assets remain equal.
- **SC-003**: In 100% of simulated load sequences, a load request is observable as accepted and in-progress before its completion is delivered.
- **SC-004**: For 1,000 simulated completions and failures, 100% of assets report the correct settled state, result or failure information.
- **SC-005**: Repeated state and diagnostics reads over unchanged state return equivalent snapshots in 100% of trials.
- **SC-006**: After any later manager-owned mutation, 100% of earlier returned state and diagnostics metadata remains unchanged.
- **SC-007**: 100% of invalid names, missing sources, invalid targets, duplicates and invalid state transitions are rejected with a code, message, phase and offending field.
- **SC-008**: After every rejection, 100% of asset records, results, failures and identities remain equal to their pre-attempt state.
- **SC-009**: In 100% of release scenarios, late completions are ignored and no released identity is reused or reinstated.
- **SC-010**: Across 100 engine cycles of pause → resume → stop → start and visibility changes, all asset records, results, failures and identities remain equivalent in 100% of cases.
- **SC-011**: In 100% of disposal scenarios, the attached asset manager is disposed once and its diagnostics remain readable afterward.
- **SC-012**: Diagnostics report correct counts, ordered identities, latest operations and latest failures in 100% of sampled states, including after disposal.
- **SC-013**: Across 1,000 asset registrations and 10,000 state or diagnostics reads, all results are correct and no read changes asset state.
- **SC-014**: The asset layer adds zero runtime dependencies and validates with the project's existing commands without a new installation step.
- **SC-015**: In 100% of settled assets, the loaded or failed outcome is observable by reading the asset state without any separate delivery mechanism.
- **SC-016**: In 100% of snapshots, manager-owned metadata is frozen while source and result values remain opaque caller-supplied references.

## Assumptions

- Terminology: a released asset was explicitly retired by `release()`; a destroyed asset was invalidated by manager disposal; “retired” covers both, and neither state can be read into a new snapshot although earlier snapshots remain unchanged.
- "Basic" asset loading covers generic opaque resources; decoding, rendering, playback, streaming and domain-specific interpretation are outside this increment.
- Source references are supplied by the developer and remain opaque; the asset layer does not define transports, file formats, network behavior or browser image handling.
- Completion and failure are delivered through deterministic injected inputs during validation; no real network or wall-clock timing is required.
- Developers observe load outcomes by reading asset state; no separate completion delivery is required in this increment.
- Manager-owned snapshot metadata is frozen; source references and loaded results remain opaque caller-supplied references and are not copied or frozen by the asset layer.
- Asset identities are manager-scoped and never reused within a manager.
- Manager states mirror the existing subsystem vocabulary: `DETACHED`, `ACTIVE`, `SUSPENDED` and `DISPOSED`.
- Engine pause, resume, stop and visibility changes do not alter asset data; reads and operations remain available while suspended.
- The same source reference may back more than one logical name; source deduplication and shared caching are outside this increment.
- Retry policy, priority scheduling, progress percentages, cancellation of individual in-progress requests and cross-manager caching are outside this increment.
- The asset layer requires no rendering surface, scene, input system, browser global or game-specific component.
- Validation uses the project's established environment and introduces no new installation step or runtime package.
