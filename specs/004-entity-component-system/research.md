# Research and Decision Log: Entity and Component System

All Technical Context unknowns are resolved below. Each entry records its context,
decision, rationale, alternatives considered and consequences, and serves as the
feature-level ADR log required by the constitution.

## R-001: Manager-scoped monotonic identities

**Context**: FR-001 and SC-001 require unique identities that are never reused within a
manager. The spec does not prescribe a format, and tests must be deterministic without
wall-clock time.

**Decision**: Each `EntityManager` assigns string identities from its own monotonic
counter: `e1`, `e2`, and so on. Destruction and disposal do not decrease the counter.
Identities are meaningful only within the owning manager.

**Rationale**: A local counter is fully deterministic, needs no global state or random
source, and makes never-reuse trivially assertable. Prefixing with `e` gives readable
diagnostics while keeping the value opaque to game code.

**Alternatives considered**: Random UUIDs were rejected because they make tests and
diagnostics order-dependent. Reusing destroyed slots was rejected by FR-001. A global
counter was rejected because it couples independent managers and leaks creation order
across games.

**Consequences**: Two managers may both have an `e1`; cross-manager isolation is therefore
enforced for `Entity` object references, not by identity string comparison. Tests that
need isolation pass the entity instance rather than its identity.

## R-002: Entity is an opaque read-only identity holder

**Context**: FR-003 requires entities to be opaque containers whose behavior comes only
from developer-supplied components, with no engine-defined game semantics.

**Decision**: `Entity` exposes only `id`, `state`, `componentNames` and `getComponent(name)`
plus `hasComponent(name)`. All mutation goes through the owning `EntityManager`. No
subclassing, inheritance or public component setter is supported.

**Rationale**: A narrow read surface prevents callers from bypassing validation, release
callbacks or diagnostics. One class for all entities satisfies composition without an
engine-specific base class per game object.

**Alternatives considered**: Mutable `entity.components` maps were rejected because they
would bypass atomicity and release bookkeeping. Subclassable entity types were rejected
because they reintroduce inheritance-based game semantics.

**Consequences**: Game code composes behavior entirely through component names and values.
The manager remains the single authority for component state and lifecycle.

## R-003: Non-null object component values, validated before mutation

**Context**: Clarification Q1 selected non-null objects as valid component data, while
FR-007 requires rejected attachments to leave the entity unchanged.

**Decision**: A component value is accepted only when `typeof value === 'object'` and
`value !== null`; arrays and class instances are allowed, functions and primitives are
rejected with `INVALID_COMPONENT_DATA` naming the `value` field. Validation happens before
entity lookup and before any map mutation.

**Rationale**: The chosen rule is a single deterministic check that keeps components as
structured data and is easy to assert in tests. Validating first makes atomicity obvious
and gives an actionable field name.

**Alternatives considered**: Accepting any value was rejected by the clarification.
Plain-object-only validation was rejected by the user's selected option. Deferred
validation was rejected because it could partially change an entity.

**Consequences**: The engine never interprets component contents. Developers who need
behavior attach objects with methods and use the optional release callback defined in
R-005.

## R-004: Trimmed names and one component per name

**Context**: FR-004, FR-005 and FR-006 require named components with at most one value per
name and validation of invalid names.

**Decision**: Component names are strings trimmed on use; empty, whitespace-only and
non-string names reject with `INVALID_COMPONENT_NAME` naming the `componentName` field.
Comparison is case-sensitive. Attaching an existing name installs the new value in one
map write, then releases the old value.

**Rationale**: Trimming matches the existing scene-name convention and avoids subtle
duplicate names caused by stray whitespace. A single map write gives atomic replacement.

**Alternatives considered**: Case-insensitive names were rejected because they would
silently merge developer-chosen types. Allowing multiple values per name was rejected by
FR-005.

**Consequences**: `componentNames` is a frozen snapshot in attachment order. A replacement
keeps the original name's position in that order.

## R-005: Optional release callback invoked exactly once

**Context**: Clarification Q3 selected optional `release()`/`dispose()` callbacks invoked
exactly once, with failures contained and recorded.

**Decision**: On replacement, removal, entity destruction or manager disposal, the manager
calls `value.release(context)` if it is a function, otherwise `value.dispose(context)` if
that is a function, otherwise no callback. `context` is frozen and contains `entityId`,
`componentName` and one of `replace`, `remove`, `destroy` or `dispose`. The component is
removed from the registry before the callback runs, so a throwing callback cannot cause a
second release. A callback failure produces a contained `RELEASE_FAILED` record in
diagnostics and does not stop other releases.

**Rationale**: Preferring `release()` gives deterministic behavior when both methods exist.
Removing first guarantees exactly-once release even if the callback throws. Containment
protects bulk disposal, matching the user's chosen behavior and FR-017.

**Alternatives considered**: Always requiring `dispose()` was rejected by the clarification.
Calling both methods was rejected because it would double cleanup. Propagating callback
failures was rejected because it would interrupt remaining releases.

**Consequences**: A release callback observes a consistent manager state in which the
component is already absent. Mutating entity operations attempted from inside a callback
reject with `REENTRANT_RELEASE` (R-008), keeping bulk operations atomic from the manager's
perspective.

## R-006: Deterministic query snapshots of identities

**Context**: FR-009 through FR-011 and SC-003 through SC-005 require complete,
deterministic, snapshot-based queries with measurable handoff cost.

**Decision**: `manager.query(requiredNames)` accepts a non-empty array of trimmed component
names, rejects invalid or duplicate-form input with `INVALID_QUERY`, and returns a frozen
array of entity identities in creation order. Duplicates in the requirement array are
normalized to a set. Empty results are successful. Later composition changes affect only
new queries.

**Rationale**: Returning identities avoids exposing mutable entity or component registries,
while creation order is stable without sorting cost. Normalizing duplicates makes invalid
requirements limited to genuinely unusable input.

**Alternatives considered**: Returning live arrays or iterators was rejected because FR-010
requires snapshots. Returning full entity objects was rejected because it would expose the
read surface to external mutation attempts and complicate isolation. Sorting by name was
rejected because creation order is already deterministic and cheaper.

**Consequences**: Callers read component values with `manager.getComponent(id, name)`.
Performance tests can measure query handoff with 1,000 entities and 10,000 queries without
allocating entity wrappers.

## R-007: Stable EntityError contract

**Context**: FR-012 requires a stable code, readable message and offending identifier or
field for every rejection, and FR-018 forbids runtime-dependency changes.

**Decision**: `EntityError` extends `EngineError`, uses a frozen `ENTITY_ERROR_CODES` map,
and adds the same optional `field` convention as `InputError` and `SceneError`. Engine
`RUNTIME_FAILURE` remains reserved for engine-owned failures.

**Rationale**: A shared error base keeps all subsystems uniform while entity-specific codes
remain machine-stable and testable.

**Alternatives considered**: Reusing raw `EngineError` was rejected because callers could
not distinguish entity failures. Message-based handling was rejected as brittle.

**Consequences**: Every documented rejection path has one code, phase and field rule, and
rejected operations are recorded in diagnostics.

## R-008: Reentrancy guard around release callbacks

**Context**: R-005 requires release callbacks, but a callback could call back into the
manager and mutate the registry while replacement, destruction or disposal is in progress.

**Decision**: A `_releasing` guard rejects `createEntity`, `attachComponent`,
`removeComponent`, `destroyEntity`, `query` and `dispose` from inside a release callback with
`REENTRANT_RELEASE`. Read-only getters and diagnostics remain allowed.

**Rationale**: A guard keeps exactly-once release and registry iteration well-defined without
queuing deferred work or introducing hidden state.

**Alternatives considered**: Allowing reentrant mutation was rejected because it can skip or
duplicate releases during bulk disposal. Queueing operations was rejected because it creates
unobservable deferred effects.

**Consequences**: Release callbacks are for cleanup only. Game logic belongs in later system
iterations, not in component release hooks.

## R-009: Bounded observational diagnostics

**Context**: FR-019 and FR-020 require counts, identities, latest operation and latest
release failure without exposing mutable registries or growing per operation.

**Decision**: Diagnostics are a frozen snapshot with `state`, `entityCount`, `entityIds`,
`componentCount`, `lastOperation` and `lastReleaseFailure`. Only the latest operation and
latest release failure are retained. Snapshots are cached and rebuilt only after observable
changes.

**Rationale**: A small snapshot is cheap to read, safe to assert and sufficient for debugging
composition problems. Excluding component values prevents diagnostics from becoming a
mutable back door into entity state.

**Alternatives considered**: A rolling event log was rejected because it grows with frames
and operations. Adding entity fields to `engine.info` was rejected because feature 001 tests
assert its exact keys.

**Consequences**: `engine.entities.diagnostics` is the engine-level surface; no
`engine.info` change is made. Diagnostics remain readable after manager disposal.

## R-010: Engine attachment without frame handoff

**Context**: FR-018 requires engine pause, resume and stop to leave entities unchanged and
engine disposal to dispose the manager, while entity behavior is independent of frame
timing.

**Decision**: `Engine.attachEntities(manager)` mirrors `attachScenes()`: one manager while
the engine is `CREATED`, exposed through read-only `engine.entities`. Initialization calls
`manager.attach()`, start/resume call `manager.resume()`, pause/stop call `manager.suspend()`,
and disposal calls `manager.dispose()`. `GameLoop` is unchanged.

**Rationale**: Mirroring the existing attachment contract minimizes new concepts. Entities are
data containers in this increment, so they need no per-frame update or render notification.

**Alternatives considered**: Adding entity calls to `GameLoop` was rejected because FR-021
makes entity behavior independent of frame scheduling and no system scheduler exists yet.
Adding a configuration key was rejected because the feature 001 configuration contract is
closed.

**Consequences**: Manager `SUSPENDED` state is observable but does not block component
operations; only disposal is terminal. An engine without an attached manager behaves exactly
as in features 001–003.

## R-011: Explicit destruction and disposal with tombstones

**Context**: FR-013 through FR-016 and the acceptance scenarios require exactly-once release,
rejection of later operations, isolation and a clean fresh manager.

**Decision**: `destroyEntity` removes the entity from the live registry, marks it `DESTROYED`,
and releases its components once. Destroyed identities stay invalid forever; no public
resurrection exists. `manager.dispose()` destroys every remaining entity once, clears the
registry and marks the manager `DISPOSED`. A new manager starts with a fresh counter and
empty registry.

**Rationale**: Removing before callbacks prevents double release, while retaining the
destroyed state on the `Entity` object makes later operations reject clearly. Clearing the
manager on disposal prevents stale references from retaining game content.

**Alternatives considered**: Implicit cleanup on engine pause was rejected by FR-018.
Reusing destroyed identities was rejected by FR-001. Keeping disposed entities in the live
registry was rejected by FR-002.

**Consequences**: Cross-manager tests use `Entity` references to prove isolation. Diagnostics
after disposal report zero entities and a disposed state while retaining the latest records.

## R-012: Deterministic injected fakes and soak design

**Context**: FR-022 and SC-004 through SC-009 forbid wall-clock, browser and rendering
dependence while requiring measurable behavior at scale.

**Decision**: `FakeComponent` records attachment and release calls with an injected
monotonically increasing sequence and supports one-shot release failures. The soak test
uses 1,000 entities, 10,000 queries, 1,000 component operations and 100 engine
pause/resume cycles without a rendering surface.

**Rationale**: Injected sequence numbers make ordering and exactly-once assertions
deterministic. A single soak suite covers the performance and state invariants together.

**Alternatives considered**: Timestamps were rejected by the constraints. Real DOM components
were rejected because validation must run in Docker without a browser.

**Consequences**: Component values are plain objects created by tests; no npm packages or
host Node.js installation are needed.
