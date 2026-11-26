# Research and Decision Log: Scene Management

All Technical Context unknowns are resolved below. Each entry records its context,
decision, rationale, alternatives considered and consequences, and serves as the
feature-level ADR log required by the constitution.

## R-001: Flat registry with one active scene

**Context**: The spec left the activation model open. Overlay scenes would add a stack of
suspended scenes, while the simplest useful increment needs only one current scene.

**Decision**: The manager owns a flat `Map` of named scenes and at most one active scene.
Activation of a different scene replaces the current one; overlay stacks are deferred.

**Rationale**: A flat registry satisfies the acceptance scenarios directly, makes
"exactly one active scene" easy to assert, and keeps the increment independent of game
object or UI concepts.

**Alternatives considered**: A push/pop stack was rejected because it requires push, pop
and top-of-stack semantics not present in the spec. Multiple simultaneously active scenes
were rejected by FR-002.

**Consequences**: The public surface has `activate(name)` but no push, pop or overlay
priority. A later feature can add stacks without changing the opaque scene contract.

## R-002: Opaque scenes with injected notifications

**Context**: FR-019 was clarified to exclude entities, components and transforms. Scenes
still need observable entry, exit, update and render behavior.

**Decision**: A `Scene` is a named container whose behavior is supplied as four lifecycle
notifications (`onEnter`, `onExit`, `onUpdate`, `onRender`) plus an optional `onDispose`.
The core never interprets scene contents.

**Rationale**: Injected notifications make scenes testable without a renderer or browser,
honor the clarification, and keep all game-specific behavior outside the engine.

**Alternatives considered**: Subclassable scenes with public state mutators were rejected
because they would invite entity/component ownership. A single `frame()` callback was
rejected because the spec requires separate update and render passes.

**Consequences**: The manager is the only owner of lifecycle state. Scene code receives a
read-only timing record and never obtains a clock, renderer context or DOM reference.

## R-003: Exit-before-enter with state-only atomic rollback

**Context**: FR-003 requires exit before enter, and FR-014 plus clarification Q2 require a
failed entry to restore the previous scene. A hook can fail during either phase.

**Decision**: A switch calls `onExit` on the outgoing scene while it remains active, then
suspends it, marks the incoming scene active and calls `onEnter`. If `onExit` throws, the
outgoing scene stays active and the incoming scene is unchanged. If `onEnter` throws, the
outgoing scene is restored as active and the incoming scene returns to its prior state. No
compensating re-entry notification is issued.

**Rationale**: The ordering and rollback give one active scene at every observable point.
State-only rollback avoids a second user callback that could fail again and keeps the
manager's own state authoritative.

**Alternatives considered**: Enter-before-exit was rejected by FR-003. Leaving a partially
entered scene active was rejected by the clarification. Replaying `onEnter` on rollback was
rejected because it doubles user-visible effects.

**Consequences**: Notification hooks must be written defensively; the engine can restore
lifecycle state but cannot undo arbitrary side effects. The transition record reports the
failure, phase and restored scene.

## R-004: Inactive scenes become suspended and reactivatable

**Context**: Clarification Q1 in `/speckit.clarify` asked what state a scene should have
after it stops being active.

**Decision**: The outgoing scene becomes `SUSPENDED`, not `REGISTERED` and not disposed.
Its opaque state is retained and a later `activate(name)` brings it back without a new
registration.

**Rationale**: Suspension matches the existing lifecycle vocabulary and lets games return
to a previous scene with its state intact, which is the behavior the user selected.

**Alternatives considered**: Resetting to `REGISTERED` was rejected because it discards
scene state. Automatic disposal was rejected because it makes revisit impossible.

**Consequences**: `REGISTERED`, `ACTIVE`, `SUSPENDED` and `DISPOSED` are documented scene
states. `SUSPENDED` is managed both by switches and by engine pause/stop.

## R-005: Paused and nested switches are rejected immediately

**Context**: FR-008 and clarification Q2 in `/speckit.clarify` required one deterministic
outcome for switches requested while paused. FR-013 required a stable rejection for nested
switches from notifications.

**Decision**: `activate(name)` rejects with `SCENE_PAUSED` while the manager is
`SUSPENDED`, and with `REENTRANT_NOTIFICATION` while any scene notification is in progress.
Neither case queues a deferred switch or changes state.

**Rationale**: Immediate rejection keeps pause a true no-op and prevents undefined
ordering from nested transitions. A stable code lets game code detect and handle the
condition.

**Alternatives considered**: Queueing until resume was rejected because it creates hidden
state. Applying immediately without frames was rejected because the user chose rejection.

**Consequences**: Gameplay transitions belong between frames, typically in the ordinary
update hook, which runs before scene notifications. A scene that requests its own switch
inside a notification receives a rejectable error.

## R-006: Frame notification failures are contained

**Context**: Clarification Q3 in `/speckit.clarify` chose to skip the rest of a failing
frame and continue later frames. GameLoop's existing catch block stops the loop on any
error escaping a phase.

**Decision**: `SceneManager.update(record)` and `render()` catch scene notification
failures internally. They record the failure in diagnostics, skip remaining scene
notifications for that frame, keep the active scene unchanged and return normally.

**Rationale**: Containment satisfies the clarification without changing feature 001
behavior for engine-owned failures. Rendering frame-end and scheduling still run.

**Alternatives considered**: Propagating the error through GameLoop was rejected because
it would stop the loop, contradicting the clarification. Silently ignoring failures was
rejected by FR-015/FR-022 observability requirements.

**Consequences**: The frame key is `timing.frameNumber`; a failed `update` suppresses only
that frame's `render`. A failed `render` is recorded and the next frame proceeds normally.

## R-007: Stable SceneError contract

**Context**: FR-011 requires a stable code, readable message and offending name or field.
The input feature already established `EngineError` with code, phase, message and details.

**Decision**: `SceneError` extends `EngineError`, uses a frozen `SCENE_ERROR_CODES` map, and
adds the same optional `field` convention as `InputError`. Consumers branch only on
`code`.

**Rationale**: A shared base keeps engine error handling uniform while a scene-specific
code set remains machine-stable and testable.

**Alternatives considered**: Reusing raw `EngineError` without scene codes was rejected
because callers could not distinguish scene failures. Message-based handling was rejected
as brittle.

**Consequences**: Every rejection path has a documented code, phase and field rule. Frame
failures use `NOTIFICATION_FAILED` in diagnostics rather than escaping to callers.

## R-008: Bounded, observational diagnostics

**Context**: FR-015 and FR-016 require diagnostics to expose scene names, active scene and
latest transition/failure without changing state. FR-021 and the performance SC disallow
unbounded growth.

**Decision**: Diagnostics are a frozen snapshot with only `state`, `sceneNames`,
`activeScene`, `lastTransition` and `lastNotificationFailure`. Only the latest attempt and
latest failure are retained; no event history grows per frame.

**Rationale**: A small snapshot is cheap to read, safe to assert in tests and sufficient
for debugging menu flows. Observational getters cannot accidentally trigger notifications.

**Alternatives considered**: A rolling log was rejected because it grows with frames and
switches. Putting scene fields in `engine.info` was rejected because feature 001 tests
assert its exact keys.

**Consequences**: `engine.scenes.diagnostics` is the single diagnostics surface. Rejected
activations update `lastTransition`; frame failures update `lastNotificationFailure`.

## R-009: Optional GameLoop scene handoff

**Context**: The scene manager must receive one update and one render per frame, and an
engine without a manager must behave exactly as before.

**Decision**: `GameLoop` gains a nullable `_scenes` reference and `setScenes(manager)`.
`_tick` calls `this._scenes?.update(record)` after the update hook and
`this._scenes?.render()` after `renderer.beginFrame()` but before the render hook.

**Rationale**: This preserves the feature 001 hook order byte for byte when no manager is
attached, keeps input `beginCycle()` before timing, and guarantees a renderer frame has
begun before any scene drawing. Wrapping user hooks instead was unnecessary and would make
the manager depend on hook wiring order.

**Alternatives considered**: Autowiring scene calls into `setUpdateHook`/`setRenderHook` was
rejected because it couples scene management to user hook assignment. Calling scene render
after the user render hook was rejected because scene drawing should share the already
begun renderer frame.

**Consequences**: `GameLoop` remains duck-typed and imports no scene modules, avoiding a
cycle. A switch from the ordinary update hook applies to that same frame; a switch from a
scene notification is rejected.

## R-010: Engine attachment and lifecycle mapping

**Context**: FR-008 and FR-009 require pause, resume, stop and dispose to map to scenes,
and the input feature established a one-shot attach pattern.

**Decision**: `Engine.attachScenes(manager)` mirrors `attachInput()`: one manager while the
engine is `CREATED`, exposed through read-only `engine.scenes`. Initialization calls
`manager.attach()`, start/resume call `manager.resume()`, pause/stop call
`manager.suspend()`, and disposal calls `manager.dispose()` after stopping the loop.

**Rationale**: Mirroring the existing attachment contract minimizes new concepts. Calling
`attach()` before `input.attach()` leaves input detached if scene attachment fails.
Stopping the loop before manager disposal prevents post-disposal frame calls.

**Alternatives considered**: Adding a scene config key was rejected because feature 001's
configuration contract is closed. Allowing multiple managers was rejected by FR-002.

**Consequences**: `attach()` is idempotent for the same manager while the engine is still
`CREATED`, so a later initialization failure can be retried. A failed initialization leaves
no scene entered and schedules no frame.

## R-011: Deterministic injected timing and fakes

**Context**: FR-018, FR-020 and SC-009 forbid wall-clock and browser dependence, while
ordering and duplicate-frame behavior must be assertable.

**Decision**: The manager forwards the engine `TimeService.record` by identity
(`frameNumber`, `deltaTime`, `timestamp`, `elapsedRuntime`, `fps`). Tests inject equivalent
records. `FakeScene` logs `{ sequence, scene, notification, timing }` entries into a shared
ordered array and supports one-shot hook failures.

**Rationale**: Reusing the engine record avoids a per-frame allocation. Sequence-based logs
and injected frame numbers make ordering, once-per-frame and failure containment
deterministic.

**Alternatives considered**: Reading `performance.now()` or using timestamps as sequence
keys was rejected by the constraints. Real DOM events were rejected because the spec
requires verification without a browser.

**Consequences**: Standalone tests must supply a finite `frameNumber`. The soak test uses
50 scenes, 1,000 switches and 10,000 frames without a rendering surface.

## R-012: Explicit disposal with tombstones

**Context**: FR-010, FR-009 and user story 6 require terminal disposal, exactly-once scene
disposal and isolation between scenes. A disposed scene name must remain rejected.

**Decision**: `Scene.dispose()` and `manager.dispose()` are terminal and invoke each
`onDispose` at most once. Directly disposed scenes remain in the registry as `DISPOSED`
tombstones so their names stay unique and activation rejects `SCENE_DISPOSED`. Manager
disposal disposes every scene once, clears active identity and leaves a terminal manager.

**Rationale**: Tombstones preserve uniqueness without allowing resurrection. Manager
disposal clears references so a retired manager does not retain game content.

**Alternatives considered**: Removing disposed names from the registry was rejected
because a new scene could then reuse a stale name. Implicit disposal on exit was rejected
by R-004.

**Consequences**: After manager disposal, diagnostics report `DISPOSED` with no active
scene and all later manager operations reject `MANAGER_DISPOSED`. A fresh manager starts
empty, satisfying SC-010.
