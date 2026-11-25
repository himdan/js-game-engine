# Feature Specification: Input System

**Feature Branch**: `002-input-system`

**Created**: 2026-11-29

**Status**: Draft

**Input**: User description: "Input System — keyboard and pointer state, bindings, and a frame-consistent input snapshot."

## Clarifications

### Session 2026-11-29

- Q: Should binding sets be saved and restored across game sessions in this increment? → A: Bindings can be exported to and imported from a plain data structure, validated on import.
- Q: What information must an actionable input error include so game developers can correct the problem? → A: A stable error code, a human-readable message, and the offending field or control name.
- Q: What should happen when the same physical control is assigned to two different actions? → A: Reject the binding set and name both conflicting actions.
- Q: Should the input model require that every game action can be performed with the keyboard alone? → A: Optional — each game declares which actions require keyboard-only access.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read a Coherent Input Snapshot (Priority: P1)

A game developer needs game logic to observe one consistent picture of all input at
the point where it runs, so decisions about movement and actions are based on a single
moment rather than events arriving mid-cycle. The input service presents the current
state of every configured action once per cycle, and that state does not change while
game logic is reading it.

**Why this priority**: Without a coherent snapshot, input handling is the most common
source of nondeterministic game behavior. This story alone delivers a usable foundation
for any game that needs to react to held controls.

**Independent Test**: Configure two actions with different controls, simulate a
sequence of presses and releases, and read the snapshot at each cycle. Verify that each
cycle reports a single consistent state, that a state observed at the start of a cycle
does not change during that cycle, and that no game-specific behavior is required.

**Acceptance Scenarios**:

1. **Given** a configured action bound to a control, **When** the control is held and a cycle begins, **Then** the snapshot reports the action as active for the whole cycle.
2. **Given** two actions bound to different controls, **When** both controls are held at once, **Then** the same snapshot reports both actions as active.
3. **Given** a snapshot already read in a cycle, **When** further input events arrive before the next cycle, **Then** the previously read snapshot remains unchanged.
4. **Given** an action with no pressed control, **When** a snapshot is read, **Then** the action is reported as inactive with no ambiguous value.
5. **Given** configured bindings, **When** diagnostic information is inspected, **Then** the active bindings, their controls and the fields present in the snapshot are observable.

---

### User Story 2 - Detect Single-Action Presses and Releases (Priority: P1)

A game developer needs to trigger discrete actions such as jumping or confirming a
menu choice exactly once per physical press. The input service reports press and
release transitions as distinct edges that are delivered once and then cleared, so
holding a control does not repeatedly fire the action.

**Why this priority**: Discrete actions are as fundamental as held state, and
auto-repeated signals from input devices otherwise cause incorrect behavior.

**Independent Test**: Simulate a press, several repeated signals while held, and a
release across several cycles. Verify exactly one press edge and one release edge are
observed, in order, and that no edges appear on cycles where nothing changed.

**Acceptance Scenarios**:

1. **Given** a released control, **When** it is pressed once, **Then** exactly one press edge for its action appears in the next snapshot.
2. **Given** a held control emitting repeated signals, **When** subsequent cycles run, **Then** no additional press edges are produced.
3. **Given** a held control, **When** it is released, **Then** exactly one release edge appears in the next snapshot.
4. **Given** a control pressed and released between two cycles, **When** the next snapshot is read, **Then** both the press and release edges are present in the order they occurred.

---

### User Story 3 - Bind Logical Actions to Controls (Priority: P1)

A game developer needs to define game-facing action names such as "move-left" or
"confirm" and map them to physical controls without changing game logic when the
mapping changes. A single action can be bound to multiple controls and is active when
any of them is pressed.

**Why this priority**: Action bindings are the boundary that keeps games independent of
specific devices and lets players remap controls.

**Independent Test**: Define an action bound to two different controls, press each one
separately, and verify the action activates for both. Replace one binding with another
and verify the new control activates the action while the removed control no longer does.

**Acceptance Scenarios**:

1. **Given** an action bound to two controls, **When** either control is pressed, **Then** the action is reported as active.
2. **Given** a binding change applied while a control is held, **When** the next cycle runs, **Then** only controls present in the new binding affect the action and no phantom action remains.
3. **Given** a binding that names an unsupported control, **When** the binding is applied, **Then** it is rejected with an actionable error naming the offending binding.
4. **Given** no explicit bindings, **When** input is initialized, **Then** no actions are reported and no game-specific defaults are assumed.
5. **Given** an exported binding set, **When** it is imported, **Then** the same actions and controls are active and any invalid entry is rejected with an actionable error.
6. **Given** one control bound to two actions, **When** the binding set is applied, **Then** it is rejected and the error names both conflicting actions.
7. **Given** an action declared keyboard-only, **When** a binding set with only pointer controls is applied, **Then** it is rejected and the error names that action.

---

### User Story 4 - Track Keyboard State Reliably (Priority: P2)

A game developer needs keyboard input to remain correct when focus changes or keys
are held during a transition. The input service tracks keys by their physical identity
rather than by the character produced, and clears all keyboard state when the page or
application loses focus.

**Why this priority**: Stuck keys after focus changes break games in ordinary desktop
use and are difficult for players to recover from.

**Independent Test**: Hold a key, simulate a focus loss, and verify the next snapshot
reports no held keys and no pending press edges. Restore focus and verify a fresh press
produces a new press edge.

**Acceptance Scenarios**:

1. **Given** a bound key held down, **When** focus is lost, **Then** the next snapshot reports the action as inactive and contains no stale held key state.
2. **Given** a key bound by physical identity, **When** the active keyboard layout changes, **Then** the same physical key still activates the same action.
3. **Given** several keys held simultaneously, **When** one is released, **Then** all others remain active.

---

### User Story 5 - Track Pointer State in Surface Coordinates (Priority: P2)

A game developer needs pointer position and button state expressed in the game's
logical surface coordinates so input works correctly regardless of display size or
scaling. The input service reports position, button presses and whether the pointer is
inside the interactive surface.

**Why this priority**: Pointer-driven games and menus need stable coordinates; raw
screen coordinates would make behavior depend on window size.

**Independent Test**: Simulate pointer movement and button presses at several surface
scales, then verify reported coordinates match the logical surface and that leaving the
surface is observable.

**Acceptance Scenarios**:

1. **Given** a logical surface size, **When** the pointer moves to a known relative location, **Then** the reported position matches that location in logical coordinates.
2. **Given** a pointer button bound to an action, **When** the button is pressed and released, **Then** exactly one press and one release edge are produced.
3. **Given** the pointer leaves the interactive surface, **When** the next snapshot is read, **Then** the pointer is reported as outside and no button remains held.
4. **Given** pointer movement with no button pressed, **When** a snapshot is read, **Then** movement is observable without activating any action.

---

### User Story 6 - Attach, Suspend and Dispose Input Cleanly (Priority: P2)

A game developer needs input collection to follow the engine lifecycle so a paused or
stopped game does not act on events, and so retiring an engine instance leaves no
callbacks or state behind. Input can be explicitly attached, suspended, resumed and
disposed.

**Why this priority**: Leaked listeners and input processed while paused cause bugs
that survive across game sessions and are hard to diagnose.

**Independent Test**: Attach input to an engine, start and pause it, simulate events
while paused, then dispose. Verify no edges are delivered while paused, no events are
processed after disposal, and no callbacks remain registered.

**Acceptance Scenarios**:

1. **Given** a paused game, **When** input events arrive, **Then** no action state or edge is delivered to game logic while it remains paused.
2. **Given** a suspended input service with keys held before suspension, **When** it resumes, **Then** no stale held state produces new actions.
3. **Given** an active input service, **When** it is disposed, **Then** all registered callbacks are removed and subsequent events have no effect.
4. **Given** a disposed input service, **When** any operation is attempted, **Then** it is rejected with an actionable error.

---

### User Story 7 - Use Touch Contacts as Input (Priority: P3)

A game developer needs touch input to participate in the same action model as keyboard
and pointer input, so a single game works on touch-capable devices without separate
game logic. Touch contacts are tracked independently and may be bound to actions.

**Why this priority**: Touch support broadens device coverage but is less critical than
establishing the core input model first.

**Independent Test**: Simulate two simultaneous touch contacts, bind one to an action,
and verify the bound contact activates its action without interference from the other
contact. End both contacts and verify all state clears.

**Acceptance Scenarios**:

1. **Given** two active touch contacts, **When** snapshots are read, **Then** each contact is distinguishable and state for one does not alter the other.
2. **Given** a touch contact bound to an action, **When** it begins and ends, **Then** one press edge and one release edge are produced.
3. **Given** a touch contact cancelled by the platform, **When** the next cycle runs, **Then** no action remains active for that contact.

---

### Edge Cases

- Input signals arriving multiple times between cycles must not generate multiple press edges for one physical press.
- Focus loss, tab suspension or a cancelled touch while a control is held must not leave stuck state.
- Press and release of the same control between two cycles must both be observable in the next snapshot.
- Remapping a binding while its old control is held must not leave a phantom active action.
- A binding naming an unknown control, an empty action name or the same control assigned to two different actions must be rejected, with the error naming the offending field and both actions in a conflict.
- Pointer coordinates outside the logical surface must be reported as outside rather than silently clamped to a misleading position.
- Simultaneous presses of controls bound to the same action must produce a single press edge for that action.
- A binding set that leaves a keyboard-only action without a keyboard control must be rejected with that action named in the error.
- An imported binding set containing unknown controls or malformed action names must be rejected with diagnostics identifying each invalid entry.
- Input arriving after disposal must be ignored and must not recreate listeners or state.
- A pointer button released outside the surface must still produce a release edge.
- Repeated timestamps or out-of-order synthetic events during verification must not corrupt action state.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The engine MUST provide a dedicated input capability that collects keyboard, pointer and touch state and exposes it to game logic without embedding game-specific behavior.
- **FR-002**: The engine MUST expose a per-cycle snapshot of all configured actions that remains consistent while it is being read.
- **FR-003**: The snapshot MUST report, for every configured action, whether it is currently active.
- **FR-004**: The snapshot MUST report press and release edges that occurred since the previous cycle, each exactly once, and MUST clear those edges after delivery.
- **FR-005**: A control pressed and released between two cycles MUST produce both a press edge and a release edge in the next snapshot, in the order they occurred.
- **FR-006**: Game logic MUST be able to bind one or more physical controls to a named logical action, and an action MUST be active when any of its bound controls is active.
- **FR-007**: Binding configuration MUST be validated, and unknown controls, empty or malformed action names and unsupported devices MUST be rejected with an actionable error identifying the problem.
- **FR-008**: With no bindings configured, the input capability MUST report no actions and MUST NOT assume game-specific defaults.
- **FR-009**: Keyboard controls MUST be identified by physical key identity so that active keyboard layout does not change an action's meaning.
- **FR-010**: All keyboard state MUST be cleared when the application loses focus or the tab is suspended, with no stale held state or press edges carried into the next cycle.
- **FR-011**: Pointer position MUST be reported in the logical surface coordinate space and MUST indicate whether the pointer is inside the surface.
- **FR-012**: Pointer buttons and touch contacts MUST be bindable to actions using the same edge and held-state rules as keyboard controls.
- **FR-013**: Simultaneous touch contacts MUST remain independently distinguishable, and ending or cancelling a contact MUST clear only that contact's state.
- **FR-014**: Input processing MUST be attachable, suspendable, resumable and disposable, and MUST follow the engine's lifecycle so that no action state or edge is delivered while the engine is paused, stopped or disposed.
- **FR-015**: Resuming after suspension or focus loss MUST NOT restore held state from before the interruption.
- **FR-016**: Disposal MUST remove all registered callbacks and reject every subsequent operation with an actionable error.
- **FR-017**: Input behavior MUST be verifiable from a controlled event source so that press, release, focus, scaling and ordering scenarios are deterministic.
- **FR-018**: The input capability MUST NOT depend on rendering, physics, scene management or any particular game object model.
- **FR-019**: The input capability MUST expose diagnostic information listing active bindings, bound controls and the fields present in the snapshot for debugging.
- **FR-020**: Action names and bound controls MUST be configurable independently of other engine subsystems and MUST NOT require changes to game logic when remapped.
- **FR-021**: A binding set MUST be exportable to a plain data representation and importable from an equivalent representation, with the same validation applied on import and each invalid entry reported with an actionable error.
- **FR-022**: Every rejected binding, import or operation after disposal MUST report a stable error code, a human-readable message, and the offending field or control name when one exists.
- **FR-023**: A binding set in which one physical control is assigned to two different actions MUST be rejected, and the error MUST name both conflicting actions.
- **FR-024**: A game MUST be able to declare that specific actions require keyboard-only access, and a binding set that leaves any such action without at least one keyboard control MUST be rejected with that action named in the error.

### Key Entities *(include if feature involves data)*

- **Action**: A named logical game intent, such as "move-left" or "confirm", with zero or more bound controls and a held state.
- **Control**: A physical input source, such as a keyboard key, pointer button or touch contact identity, that can be bound to an action.
- **Input Snapshot**: The per-cycle, read-only view containing each action's held state, press and release edges, pointer position and pointer-inside indicator, and touch contact information.
- **Binding Set**: The complete collection of action-to-control mappings, including validation state, diagnostics for rejected entries, and a portable representation that can be exported and imported.
- **Touch Contact**: An independently identified touch interaction with a start, end or cancellation state.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of simulated press and release sequences, each physical press produces exactly one press edge and each release produces exactly one release edge at the next cycle.
- **SC-002**: In 100% of focus-loss and tab-suspension scenarios, the next snapshot reports zero held controls and zero stale edges.
- **SC-003**: In 100% of sampled cycles, input state read by game logic reflects one coherent moment and cannot change during that cycle.
- **SC-004**: Binding changes take effect within one cycle in 100% of verified cases, with no phantom actions from removed controls.
- **SC-005**: 100% of invalid binding configurations are rejected with an error containing a stable code, a human-readable message and the offending field or control name.
- **SC-006**: Pointer positions match expected logical surface coordinates within 1 pixel in 100% of scaling scenarios.
- **SC-007**: Two or more simultaneous touch contacts are tracked without cross-talk in 100% of trials.
- **SC-008**: At the engine's default cadence of 60 fps (16.67 ms per frame), input processing adds under 1 percent of total frame time (under 0.167 ms per cycle) with 50 configured actions, measured as the mean over 10,000 cycles.
- **SC-009**: After disposal, 0 callbacks remain registered and 0 events are processed in every verified scenario.
- **SC-010**: A developer can bind and use an action without modifying game logic in 100% of remapping scenarios.
- **SC-011**: In 100% of export-and-import round trips, the restored binding set activates exactly the same actions and controls as the original.
- **SC-012**: 100% of binding sets that assign one control to two actions are rejected with an error naming both actions.
- **SC-013**: 100% of binding sets that omit a keyboard control for a keyboard-only action are rejected with that action named in the error.

## Assumptions

- Keyboard, pointer and touch are the input modalities in this increment; gamepads, motion sensors and other devices are out of scope.
- The engine lifecycle from the completed core increment governs when input may be attached, active or disposed.
- Press and release edges are delivered once per cycle and cleared after delivery; games that need held state read the active flag instead.
- Controls are identified by physical identity; character translation and keyboard layout are the platform's responsibility.
- Pointer coordinates are interpreted against a logical surface whose size is supplied by the engine and may differ from display size.
- Binding configuration is supplied by the game and contains no defaults specific to any game genre.
- Keyboard-only access is declared per action by the game; the engine does not impose it by default.
- Input events originate from the browser platform at runtime; automated verification supplies equivalent events from a controlled source.
- Focus loss, tab suspension, pointer exit and touch cancellation are treated as interruptions that clear affected held state.
- Touch contacts are represented independently but share the same action model as keyboard and pointer controls.
- Input collection is independent of rendering, scenes, entities and physics, which will be specified separately.
