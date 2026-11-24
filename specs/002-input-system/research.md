# Research and Decision Log: Input System

All Technical Context unknowns are resolved below. Each entry records its context,
decision, rationale, alternatives considered and consequences, and serves as the
feature-level ADR log required by the constitution.

## R-001: Snapshot-based input consumption

**Context**: The spec requires game logic to read one coherent input state per cycle and
to receive discrete press and release edges, but does not prescribe how events reach game
logic.

**Decision**: Input is consumed by polling a frozen snapshot once per cycle. Events are
buffered between cycles, and the snapshot presents held state plus ordered edges at cycle
start. Game logic never receives a per-event callback.

**Rationale**: Polling gives deterministic ordering and a single coherent moment per
cycle, which is exactly what the acceptance criteria require. It also keeps input
independent of game object and rendering models.

**Alternatives considered**: Direct event callbacks were rejected because they deliver
input mid-cycle and make tests order-dependent. A hybrid push/pull model was rejected as
unnecessarily complex for v1.

**Consequences**: The game loop must call a begin-cycle operation before update hooks.
Snapshots can be cached and frozen, and tests can assert exact per-cycle content.

## R-002: Physical control identity

**Context**: FR-009 requires keyboard bindings to remain stable across keyboard layouts.

**Decision**: Controls are identified by stable physical identity: keyboard keys by their
physical key code, pointer buttons by button index, and touch contacts by platform
contact identifier. Character values and layout translations are never used as identity.

**Rationale**: Physical identity is the only representation that satisfies the layout
independence requirement and that works consistently for non-Latin layouts.

**Alternatives considered**: Character-based identity was rejected because it changes
with layout and modifiers. Display labels were rejected because they vary by locale.

**Consequences**: The documented control vocabulary uses physical identifiers; games
that want display labels must translate them outside the core.

## R-003: Binding set representation and persistence

**Context**: Clarification Q1 chose export and import of binding sets as plain data,
without a persistence service. Clarification Q4 left keyboard-only access to game
declaration. Terminology also needed a canonical name.

**Decision**: A binding set is the canonical term for an immutable, normalized collection
of action-to-control mappings plus per-action keyboard-only declarations. Its plain-data
form is a simple object with an `actions` map and a `keyboardOnly` list. Export produces
a fresh plain copy; import validates the entire structure before applying it.

**Rationale**: A single canonical term removes the earlier "binding configuration"
synonym. A plain-data form is portable without committing the engine to a storage API,
and full validation before application keeps imported state trustworthy.

**Alternatives considered**: Class instances with methods were rejected as a poor
serialization boundary. Automatic persistence was rejected by clarification Q1. Partial
import application was rejected because it can leave incoherent bindings.

**Consequences**: The plain-data shape is a public contract in `contracts/bindings.md`;
games may persist it however they choose. The engine owns no storage.

## R-004: Conflicting control assignments

**Context**: Clarification Q3 resolved the meaning of "duplicate conflicting binding":
one physical control assigned to two different actions.

**Decision**: Applying or importing a binding set in which one control belongs to two
actions is rejected. The error names both conflicting actions.

**Rationale**: Silent resolution would make action behavior depend on binding order and
break predictability. Rejection surfaces the mistake at configuration time.

**Alternatives considered**: Activating both actions was rejected because it makes a
single press produce unrelated game effects. Last-assignment-wins was rejected because it
depends on map iteration order.

**Consequences**: Validation must check cross-action uniqueness, not only per-action
duplicates. Multiple controls for one action remain allowed.

## R-005: Error contract

**Context**: Clarification Q2 defined the minimum content of an actionable error, and the
spec requires consistent errors across bindings, imports and lifecycle operations.

**Decision**: Every rejected operation raises an `InputError` carrying a stable code, a
human-readable message, and the offending field or control name in a `field` detail when
one exists. `InputError` extends the existing `EngineError` shape so consumers can handle
all engine failures through one mechanism.

**Rationale**: A stable code supports programmatic handling, the message supports humans,
and the field identifies the exact entry to fix. Reusing the established error shape
avoids a second, incompatible error protocol.

**Alternatives considered**: Message-only errors were rejected as untestable and hard to
handle. A separate error base class was rejected because it would fragment error handling.

**Consequences**: Codes are enumerated in `contracts/errors.md`; message wording is not
part of the contract. Tests assert code and field, not prose.

## R-006: Keyboard-only action declarations

**Context**: Clarification Q4 made keyboard-only access opt-in per action rather than a
global requirement.

**Decision**: Each action may be declared keyboard-only. A binding set that leaves such
an action without at least one keyboard control is rejected, naming the action. Actions
without the declaration may use pointer or touch controls exclusively.

**Rationale**: This supports accessibility where it matters without forcing a single
input style on every game, matching the game-declared clarification.

**Alternatives considered**: Requiring keyboard bindings for all actions was rejected by
clarification Q4. No accessibility rule at all was rejected because it would leave the
accessibility decision implicit.

**Consequences**: Validation needs the keyboard-only list as well as the action map, and
export/import must preserve it.

## R-007: Interruption handling

**Context**: The spec requires focus loss, tab suspension, pointer exit and touch
cancellation not to leave stuck state, while also requiring a release edge when a pointer
button is released outside the surface.

**Decision**: Focus loss and tab suspension clear all held state silently with no
synthesized edges. Pointer exit marks the pointer outside and clears held buttons while
emitting a release edge for buttons that were held. Touch cancellation clears only the
affected contact silently. No interruption synthesizes a press edge.

**Rationale**: Stuck keys are harmful, but games still need to know when a pointer action
ended outside the play area. Distinguishing interruptions by whether they represent a
real release keeps both requirements satisfiable.

**Alternatives considered**: Synthesizing release edges for all interruptions was
rejected because it violates the zero-stale-edge success criterion. Ignoring pointer exit
was rejected because it leaves buttons apparently held forever.

**Consequences**: The event queue needs distinct clear and release operations; tests
cover each interruption separately.

## R-008: Pointer coordinate normalization

**Context**: FR-011 and SC-006 require pointer position in logical surface coordinates
with an explicit inside indicator, independent of display scaling.

**Decision**: Raw pointer coordinates are translated through the supplied surface bounds
into logical dimensions. The snapshot reports the translated position and a boolean
inside flag. Out-of-surface positions are reported as-is with `inside: false`; they are
not clamped.

**Rationale**: Reporting the true position avoids misleading values at edges, while the
inside flag lets game logic decide how to react. Scaling through surface bounds satisfies
the 1-pixel accuracy criterion.

**Alternatives considered**: Clamping to bounds was rejected by the spec edge cases.
Reporting raw device coordinates was rejected because it couples games to display size.

**Consequences**: The controller needs a surface abstraction providing logical dimensions
and bounds; this is injected in tests via `FakeInputSurface`.

## R-009: Edge ordering and once-per-cycle delivery

**Context**: FR-004 and FR-005 require each edge exactly once, ordered, including a press
and release that both happen between two cycles.

**Decision**: Events are appended to a reused ordered queue. At begin-cycle, the controller
derives held state and press/release edges from the queue in arrival order, publishes one
frozen snapshot, then clears the queue and edges. Auto-repeat keydown events for an
already-held key are ignored.

**Rationale**: Arrival order is the only deterministic order available, and clearing after
publication enforces once-only delivery without extra bookkeeping in game logic.

**Alternatives considered**: Computing edges from timestamps was rejected because
synthetic events may share timestamps. Persistent edge flags were rejected because they
would re-deliver edges on later cycles.

**Consequences**: Steady-state work reuses the queue and snapshot objects; a soak test
verifies allocation stability and edge counts.

## R-010: Touch contacts

**Context**: The spec requires independently distinguishable simultaneous touch contacts
and leaves a contact limit unresolved.

**Decision**: Every contact reported by the platform is tracked independently by its
identifier with begin, end and cancel states. No artificial maximum is imposed by the
core; the only scale assumption is the 50-action performance target.

**Rationale**: A fixed cap would reject legitimate multi-touch scenarios and is not
justified by any requirement. Independent identifiers already prevent cross-talk.

**Alternatives considered**: A fixed cap of five contacts was rejected as arbitrary.
Merging all touches into one pointer was rejected because it violates independence.

**Consequences**: The snapshot carries a contact list; tests verify two or more contacts
without interference. The outstanding scale question is resolved here.

## R-011: Suspension and listener ownership

**Context**: FR-014 requires no action state or edge delivery while the engine is paused,
stopped or disposed, and FR-015 forbids restoring held state after suspension.

**Decision**: The controller has DETACHED, ACTIVE, SUSPENDED and DISPOSED states. `attach()`
adds platform listeners, `suspend()` removes them and clears all state, `resume()` reattaches
with a fresh baseline, and `dispose()` is terminal. While suspended, snapshots report no
active actions and no edges.

**Rationale**: Removing listeners during suspension guarantees that no event can affect
game logic, and a fresh baseline prevents stale held state on resume.

**Alternatives considered**: Keeping listeners attached and filtering events was rejected
because it still processes events while paused and complicates state resets. Reattaching
after disposal was rejected by the terminal-disposal requirement.

**Consequences**: Tests assert listener counts and that a held key before suspension does
not produce an action after resume.

## R-012: Deterministic testability

**Context**: Press, release, focus, scaling and ordering scenarios must be verifiable
without real devices or wall-clock timing.

**Decision**: All platform event sources are injected. `FakeEventSource` emits ordered
keyboard, pointer and touch events with explicit sequence numbers; `FakeInputSurface`
supplies logical dimensions and bounds. Tests run under `node:test` in Docker.

**Rationale**: Injection removes timing nondeterminism and lets tests exercise rare
sequences such as press-and-release within one cycle.

**Alternatives considered**: Driving real browser events was rejected as flaky and slow.
Mocking global browser APIs directly was rejected because it couples tests to platform
details instead of contracts.

**Consequences**: The public constructor accepts dependencies; production code supplies
browser adapters, tests supply fakes.

## R-013: Engine integration point

**Context**: The input subsystem must follow engine lifecycle and run before update hooks
without changing feature 001 configuration validation.

**Decision**: The engine gains an explicit `attachInput(controller)` method. Engine
initialization attaches input, start and resume activate it, pause and stop suspend it,
and disposal disposes it. The game loop calls `beginCycle()` immediately before the update
hook. No new top-level configuration key is introduced.

**Rationale**: An explicit registration method avoids modifying the closed configuration
schema from feature 001 and keeps input optional for games that do not need it.

**Alternatives considered**: Adding an `input` config key was rejected because it would
change the validated configuration contract. Requiring games to wire lifecycle manually
was rejected because it invites leaked listeners.

**Consequences**: `contracts/engine-integration.md` defines call order and state mapping;
existing engine tests must continue to pass unchanged.

## R-014: Import atomicity

**Context**: Clarification Q1 requires validation on import but does not say what happens
to current bindings when part of an import is invalid.

**Decision**: Import validates the entire plain-data structure first. If any entry is
invalid, the current binding set is left untouched and all offending entries are reported.
Only a fully valid import is applied.

**Rationale**: Atomic application prevents a half-updated binding set that no longer
matches game expectations and is easier to test and reason about.

**Alternatives considered**: Applying valid entries and skipping invalid ones was rejected
because it silently changes behavior. Clearing bindings before validation was rejected
because it leaves the game unusable on failure.

**Consequences**: Import needs a two-phase validate-then-apply flow; tests assert the old
bindings remain active after a failed import.

## R-015: Capability detection and failure

**Context**: The engine must fail gracefully when a browser lacks required input
capabilities, consistent with Principle 9.

**Decision**: `attach()` checks for the required platform facilities and rejects with
`CAPABILITY_UNAVAILABLE`, naming the missing facility. Unsupported control identifiers are
rejected during binding validation with `UNSUPPORTED_CONTROL`.

**Rationale**: Early capability checks give a clear diagnostic instead of silent no-op
input, and match the established engine capability-detection pattern.

**Alternatives considered**: Deferring failures until the first event was rejected because
it hides configuration errors. Feature detection by user agent was rejected by the
constitution.

**Consequences**: Capability checks are injectable through the event source and surface
fakes; both failure codes are part of the public error contract.

## R-016: Scope boundaries and terminology

**Context**: The clarification report left minor outstanding items: no canonical glossary
section and no explicit record of rejected alternatives.

**Decision**: The canonical terms are action, control, binding set, snapshot and touch
contact as defined in `data-model.md`; the synonym "binding configuration" is retired
everywhere. Rejected alternatives are recorded in these ADRs. Gamepads, motion sensors,
raw input persistence, rendering, physics, scenes and entities remain out of scope.

**Rationale**: Consistent terminology prevents contract drift, and recording rejected
alternatives satisfies evidence-based development without adding a separate glossary
artifact.

**Consequences**: Contracts use only the canonical terms; the outstanding clarification
items are resolved at plan level and need not block `/speckit.tasks`.
