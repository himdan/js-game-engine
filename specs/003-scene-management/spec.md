# Feature Specification: Scene Management

**Feature Branch**: `003-scene-management`

**Created**: 2026-11-29

**Status**: Draft

**Input**: User description: "Scene management — named scenes, deterministic activation and switching, frame lifecycle integration, pause/resume, disposal and diagnostics, as the next part of the 2D engine foundation."

## Clarifications

### Session 2026-11-29

- Q: Should activation support a stack of suspended overlay scenes, or keep one current scene? → A: A flat registry with exactly one active scene; overlay stacks are a later increment.
- Q: What should happen when a scene's entry notification fails? → A: Activation is atomic — the previous scene is restored as active and the failed scene is not left partially entered.
- Q: Should scenes own game objects and components in this increment? → A: No — scenes are opaque containers; entities, components and transforms are introduced separately.
- Q: When a scene stops being active, what state should it be in? → A: Suspended, and it can be reactivated later with its state preserved.
- Q: What should happen when a scene switch is requested while the engine is paused? → A: Reject it with a stable error and leave the active scene unchanged.
- Q: If a scene's update or render notification fails during a frame? → A: Skip the rest of that frame's scene notifications and continue with later frames.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Register and Activate Scenes (Priority: P1)

A game developer needs to define distinct parts of a game, such as a title screen and a
playfield, and make one of them current at a time. The scene manager keeps a named
registry of scenes and activates a chosen scene through a single, observable transition.
Switching never leaves two scenes current at once.

**Why this priority**: Scene activation is the minimum useful slice; a game can already
organize its content into independent parts and move between them without any other
subsystem.

**Independent Test**: Register several named scenes, activate one, then switch to
another. Verify that exactly one scene is reported as active after each switch, that the
outgoing scene is notified before the incoming scene, and that activating the already
active scene does not re-run either notification.

**Acceptance Scenarios**:

1. **Given** an empty scene manager, **When** a named scene is registered, **Then** it appears in the registry and no scene is active.
2. **Given** two registered scenes, **When** one is activated, **Then** it is the only scene reported as active.
3. **Given** an active scene and another registered scene, **When** the manager switches to the other scene, **Then** the outgoing scene is exited before the incoming scene is entered.
4. **Given** a scene already active, **When** activation is requested for that same scene, **Then** no exit or enter notification occurs and the active scene is unchanged.
5. **Given** a request to activate a name that is not registered, **When** the request is made, **Then** it is rejected with an actionable error naming the unknown scene.

---

### User Story 2 - Drive One Scene Per Frame (Priority: P1)

A game developer needs the active scene to receive exactly one update and one render
pass per engine frame, so game behavior advances once and in a predictable order.
Scene passes follow the engine lifecycle and never run for inactive scenes.

**Why this priority**: Without a single, ordered per-frame handoff, games suffer from
double updates, missing renders, or background scenes consuming time while hidden.

**Independent Test**: Register two scenes with observable update and render notifications,
activate the first, run several frames, switch to the second, and run more frames. Verify
that each frame produces one update followed by one render for the current scene only,
and that no notifications occur when no scene is active.

**Acceptance Scenarios**:

1. **Given** an active scene, **When** a frame runs, **Then** its update notification occurs before its render notification and neither occurs more than once.
2. **Given** two registered scenes with only the second active, **When** a frame runs, **Then** the first scene receives no update or render notification.
3. **Given** no active scene, **When** several frames run, **Then** no scene receives an update or render notification.
4. **Given** an active scene, **When** a frame runs while the engine is paused, **Then** no scene update or render notification is delivered.
5. **Given** a scene switch between frames, **When** the next frame runs, **Then** only the newly active scene is updated and rendered.

---

### User Story 3 - Follow Engine Lifecycle and Preserve Scene State (Priority: P2)

A game developer needs scene activity to follow the engine's own lifecycle, so pausing,
resuming and stopping a game suspend scene behavior without losing which scene was
current, and disposing the engine releases every scene.

**Why this priority**: Lifecycle leaks are difficult to diagnose and can leave callbacks
or content alive after a game session has ended.

**Independent Test**: Activate a scene, run frames, pause and resume, stop, then dispose
the engine. Verify that notifications stop while paused or stopped, that resume returns
to the same scene, and that no scene receives notifications after disposal.

**Acceptance Scenarios**:

1. **Given** an active scene, **When** the engine pauses, **Then** the scene is suspended and receives no further frame notifications.
2. **Given** a suspended scene after a pause, **When** the engine resumes, **Then** the same scene becomes active again without a new registration.
3. **Given** a running game, **When** the engine stops, **Then** the active scene is suspended and no further frames notify it.
4. **Given** a registered scene, **When** the engine is disposed, **Then** all scenes are disposed and later operations on them are rejected.
5. **Given** a scene suspended by pause, **When** a switch is requested while paused, **Then** the switch is rejected with a stable error, the active scene is unchanged, and no frame notification occurs while paused.

---

### User Story 4 - Reject Invalid Operations With Actionable Errors (Priority: P2)

A game developer needs clear feedback when a scene operation is invalid, so integration
mistakes are found at the point of misuse rather than as puzzling behavior later. Errors
identify the operation, the offending scene and the reason.

**Why this priority**: A small, stable set of errors makes the subsystem safe to use
without reading its internals and makes failures testable.

**Independent Test**: Attempt duplicate registration, activation of an unknown name,
operations on a disposed manager, and a switch requested from inside a scene
notification. Verify each is rejected with a stable code, a readable message and the
relevant scene name, and that manager state remains consistent afterward.

**Acceptance Scenarios**:

1. **Given** a registered scene name, **When** another scene uses the same name, **Then** registration is rejected naming the duplicate.
2. **Given** a disposed scene manager, **When** any operation is attempted, **Then** it is rejected and no notifications occur.
3. **Given** a scene notification in progress, **When** that notification requests another switch, **Then** the nested switch is rejected rather than producing an undefined ordering.
4. **Given** a rejected operation, **When** the manager is inspected, **Then** the previously active scene is still active and the registry is unchanged.
5. **Given** a scene whose activation notification fails, **When** the failure is reported, **Then** it identifies the scene and the phase that failed.

---

### User Story 5 - Observe Scene State Through Diagnostics (Priority: P3)

A game developer needs to inspect which scenes exist, which is current, and what the
last transition did, so integration problems and menu flows can be verified without
instrumenting game code.

**Why this priority**: Observability turns scene flow into something that can be asserted
in tests and understood during development.

**Independent Test**: Register scenes, activate and switch between them, induce a
rejected transition, and inspect diagnostics at each point. Verify the current scene,
registered names and latest transition outcome are observable and change only when the
scene state changes.

**Acceptance Scenarios**:

1. **Given** several registered scenes, **When** diagnostics are inspected, **Then** all registered scene names are listed.
2. **Given** an active scene, **When** diagnostics are inspected, **Then** the active scene is identifiable and no other scene is reported active.
3. **Given** a completed switch, **When** diagnostics are inspected, **Then** the outgoing and incoming scenes and their order are observable.
4. **Given** a rejected transition, **When** diagnostics are inspected, **Then** the rejection and its reason are observable.
5. **Given** a disposed manager, **When** diagnostics are inspected, **Then** disposal is observable and no scene is reported active.

---

### User Story 6 - Dispose Scenes Explicitly and Reuse the Manager (Priority: P3)

A game developer needs disposal to be explicit and complete, and needs a manager that can
be retired without leaving references to game content behind. Disposing one scene must
not silently affect the others.

**Why this priority**: Explicit ownership of release keeps long-running pages and
multiple game instances from accumulating stale scenes.

**Independent Test**: Register several scenes, dispose one that is not active, then
dispose the whole manager. Verify the disposed scene can no longer be activated, the
other scenes remain usable, and after manager disposal no scene can be activated again.

**Acceptance Scenarios**:

1. **Given** a registered scene, **When** it is disposed directly, **Then** later activation attempts naming it are rejected.
2. **Given** an active scene, **When** it is disposed directly, **Then** no scene remains active and later frames produce no notifications.
3. **Given** three registered scenes, **When** one is disposed, **Then** the other two remain registered and activatable.
4. **Given** a manager with registered scenes, **When** the manager is disposed, **Then** every scene is disposed exactly once.
5. **Given** a disposed manager, **When** a new manager of the same kind is created, **Then** it starts with an empty registry and no active scene.

---

### Edge Cases

- Switching to the already active scene must not exit, re-enter, or produce a transition record.
- A scene registered while another is active must not change which scene is active.
- A switch requested while paused is rejected with a stable error, leaves the active scene unchanged, and never delivers a frame notification while paused.
- A notification that throws must not leave two scenes active or a half-entered scene current. A failing frame notification skips the rest of that frame's scene notifications but does not suspend the active scene or stop later frames, and the failure is observable.
- A scene disposed while active must leave no active scene and must not be re-entered by a later frame.
- Duplicate scene names, unknown names and operations after disposal are rejected without mutating state.
- A manager with no registered scenes still supports frame execution as a no-op.
- Many registered scenes and many consecutive switches must not accumulate transition records or listeners without bound.
- Scene notifications never read wall-clock time or depend on real frame pacing; deterministic injected timing is sufficient to verify ordering.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST allow a developer to register a scene under a unique, non-empty name and list all registered scene names.
- **FR-002**: The system MUST allow exactly one registered scene to be active at a time and MUST report no active scene when none has been activated.
- **FR-003**: A scene switch MUST notify the outgoing scene of exit before notifying the incoming scene of entry, MUST place the outgoing scene in the suspended state, and MUST NOT leave both active at any observable point.
- **FR-004**: Requesting activation of the already active scene MUST be a no-op with no entry or exit notification.
- **FR-005**: A scene activation MUST use a flat registry with one current scene; overlay stacks MUST NOT be introduced in this increment.
- **FR-006**: Each engine frame MUST deliver at most one update notification followed by at most one render notification, and only to the active scene.
- **FR-007**: Frames within which no scene is active MUST produce no scene notifications.
- **FR-008**: Pausing the engine MUST suspend the active scene and stop all scene frame notifications; resuming MUST restore the same scene as active. A switch requested while paused MUST be rejected with a stable error and MUST NOT change the active scene.
- **FR-009**: Stopping the engine MUST suspend the active scene, and disposing the engine MUST dispose every registered scene exactly once.
- **FR-010**: Disposing a scene or manager MUST be terminal, and all later operations on that object MUST be rejected.
- **FR-011**: Every rejected operation MUST report a stable code, a readable message and the scene name or field that caused the rejection.
- **FR-012**: Registering a duplicate name, activating an unknown name, and operating on a disposed object MUST be rejected without changing scene state.
- **FR-013**: A switch requested from inside a scene notification MUST be rejected with a stable code instead of starting a nested transition.
- **FR-014**: A failed entry notification MUST be reported and MUST restore the previous scene as active, leaving no partially entered scene current.
- **FR-015**: Diagnostics MUST expose the registered scene names, the active scene if any, the outcome of the latest attempted transition, and the latest scene notification failure if any.
- **FR-016**: Diagnostics MUST be observational only and MUST NOT alter lifecycle state or trigger notifications.
- **FR-017**: The system MUST NOT include game-specific scenes, content or behavior, and MUST NOT require a developer to modify the engine to add a scene.
- **FR-018**: Scene behavior MUST remain independent of any rendering backend and MUST receive frame timing from the engine rather than obtaining it directly.
- **FR-019**: Scenes MUST be opaque containers in this increment; entities, components and transforms MUST NOT be defined by scene management.
- **FR-020**: All scene behavior MUST be verifiable with injected deterministic timing and without a real browser, real wall-clock time or a rendering surface.
- **FR-021**: The scene subsystem MUST add no runtime dependencies and MUST NOT require network access for testing or validation.
- **FR-022**: A failure in a scene's update or render notification MUST be contained to that frame: remaining scene notifications in the frame are skipped, the engine loop continues, the same scene stays active, and the failure is observable in diagnostics.

### Key Entities *(include if feature involves data)*

- **Scene**: A named, independently disposable part of a game with observable lifecycle state (registered, active, suspended or disposed). A scene that stops being active becomes suspended and can be activated again with its state preserved. Scenes have notifications for entry, exit, update and render.
- **Scene Manager**: The registry and lifecycle owner that enforces one active scene, performs switches and maps engine lifecycle changes to scenes.
- **Transition**: A recorded change of active scene with an outgoing scene, an incoming scene, an order of notifications and an outcome of success or rejection.
- **Frame Handoff**: The single update-then-render notification delivered to the active scene for one engine frame, carrying engine-supplied timing only.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A developer can register 10 scenes and perform 1,000 switches with exactly one active scene after every completed switch, in 100% of cases.
- **SC-002**: In 1,000 sampled switches, the exit notification of the outgoing scene precedes the entry notification of the incoming scene in 100% of cases, with no overlapping active scenes.
- **SC-003**: With 50 registered scenes, mean frame handoff processing stays below 0.167 ms over 10,000 frames, measured without a rendering surface.
- **SC-004**: When no scene is active, 100% of frames produce zero scene notifications.
- **SC-005**: Across 100 pause and resume cycles, the same scene is active after every resume in 100% of cases, and zero notifications occur while paused.
- **SC-006**: 100% of invalid operations defined in the acceptance scenarios are rejected with a code, message and offending name or field.
- **SC-007**: After manager disposal, zero scene notifications occur across 100 subsequent frames and 100 subsequent operations.
- **SC-008**: Diagnostics identify the active scene and every registered scene in 100% of sampled states, and a rejected transition is observable in 100% of sampled rejections.
- **SC-009**: All acceptance scenarios pass with fully deterministic injected timing and no dependence on wall-clock time.
- **SC-010**: A fresh manager created after disposal starts with an empty registry and no active scene in 100% of trials.

## Assumptions

- The engine lifecycle, game loop and input subsystem from the preceding increments are available, and scene management attaches to the engine in the same managed way.
- The initial scope is a flat collection of named scenes with one active scene; overlay stacks are a later increment.
- Scenes are opaque, independent parts of a game; game objects, components and transforms are a separate future concern.
- Frame timing comes from the engine's existing time service; scene code never reads a clock directly.
- The existing renderer boundary remains unchanged; scenes describe behavior and content, not a rendering backend.
- Asset loading, audio, animation, physics and editor tooling are outside this increment.
- Validation is performed with the existing Docker Compose environment; no host runtime installation is required.
