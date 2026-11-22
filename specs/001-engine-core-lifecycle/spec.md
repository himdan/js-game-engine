# Feature Specification: Engine Core and Lifecycle

**Feature Branch**: `001-engine-core-lifecycle`

**Created**: 2026-11-27

**Status**: Draft

**Input**: User description: "Engine Core and Lifecycle - foundational runtime for initializing, configuring, starting, updating, rendering, pausing, resuming, stopping and disposing a browser-based 2D game application."

## Clarifications

### Session 2026-11-27

- Q: After a runtime is stopped, can that same instance be started again without creating or reinitializing it? → A: No - a stopped instance is terminal; create or reinitialize a new instance to run again.
- Q: When a lifecycle operation is invalid for the runtime's current state, should the engine report an error or silently do nothing? → A: Report an actionable error for every invalid transition.
- Q: What is the maximum delta time the engine should report after a long pause or an inactive tab? → A: 250 milliseconds.
- Q: What target frame rate should the engine use when the configuration does not specify one? → A: 60 frames per second.
- Q: How much frame time may runtime diagnostics add during normal execution? → A: Under 1 percent frame time.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Initialize Engine Runtime (Priority: P1)

As a game developer, I want to create an engine runtime associated with a target
rendering surface using a configuration object, so that I can set up a game with
minimal steps and predictable behavior.

**Why this priority**: P1 because every other capability depends on a valid,
configured Engine Instance. Without it no game can be built.

**Independent Test**: Supply a valid rendering surface and a supported configuration,
then confirm the runtime exists, the configuration is applied, invalid input produces
an actionable error, and no Game Loop has started.

**Acceptance Scenarios**:

1. **Given** a valid rendering surface, **When** the engine is initialized, **Then** an Engine Instance is created and associated with that surface.
2. **Given** a complete supported configuration, **When** initialization completes, **Then** every supplied option is applied and observable.
3. **Given** an invalid rendering surface or unsupported configuration value, **When** initialization is attempted, **Then** an actionable error identifies the problem.
4. **Given** the default automatic-startup setting, **When** initialization completes, **Then** no Game Loop is active.

---

### User Story 2 - Configure Runtime Behavior (Priority: P1)

As a game developer, I want to configure runtime properties with documented defaults
and validation, so that I can adapt the engine to my game without reading internals.

**Why this priority**: P1 because configuration is consumed during initialization and
determines all later lifecycle behavior.

**Independent Test**: Initialize with no configuration, then with valid overrides and
with invalid values, and verify defaults, overrides, fallbacks and rejections.

**Acceptance Scenarios**:

1. **Given** no configuration, **When** the engine initializes, **Then** all documented defaults are applied, including a target frame rate of 60 frames per second.
2. **Given** valid overrides for all supported properties, **When** the engine initializes, **Then** each override takes effect.
3. **Given** an invalid value with a documented fallback, **When** initialization occurs, **Then** the fallback is applied and a diagnostic is emitted.
4. **Given** an invalid value without a documented fallback, **When** initialization occurs, **Then** the value is rejected with an actionable error.

---

### User Story 3 - Start and Execute Cycles (Priority: P1)

As a game developer, I want to explicitly start the engine and have it execute
update and render cycles, so that my game can advance and display its state.

**Why this priority**: P1 because it delivers the core executable behavior of the
engine and underpins every game built on it.

**Independent Test**: Start an initialized runtime and observe consecutive cycles,
verifying timing setup, phase order, and that no duplicate loop is created.

**Acceptance Scenarios**:

1. **Given** an initialized runtime, **When** it is started, **Then** the Game Loop activates and timing is initialized before the first update.
2. **Given** a running runtime, **When** start is called again, **Then** no second Game Loop is created.
3. **Given** an active cycle, **When** it executes, **Then** frame timing is calculated, update runs before rendering, and the next cycle is scheduled.
4. **Given** a paused or stopped runtime, **When** a cycle would occur, **Then** rendering is skipped.

---

### User Story 4 - Pause and Resume (Priority: P2)

As a game developer, I want to pause and resume the engine, so that I can control
execution without losing game state.

**Why this priority**: P2 because it is essential for practical game control but
depends on a working Game Loop.

**Independent Test**: Start a runtime, pause it, confirm cycles stop while state is
retained, then resume and confirm clean continuation without duplicate loops.

**Acceptance Scenarios**:

1. **Given** a running runtime, **When** pause is called, **Then** updates and rendering stop and current game state is retained.
2. **Given** a paused runtime, **When** resume is called, **Then** execution restarts with timing references reset.
3. **Given** repeated pause or resume calls, **When** they are issued, **Then** they are handled safely without duplicate loops or errors.
4. **Given** a long pause, **When** execution resumes, **Then** the first delta time is at or below 250 milliseconds.

---

### User Story 5 - Stop Execution (Priority: P2)

As a game developer, I want to stop the engine, so that I can terminate execution
safely and deterministically.

**Why this priority**: P2 because clean termination is required for reliability but
is not needed for the first playable increment.

**Independent Test**: Start then stop a runtime and verify no further updates,
rendering or scheduled callbacks remain, and the stopped state is observable.

**Acceptance Scenarios**:

1. **Given** a running runtime, **When** stop is called, **Then** the pending cycle is cancelled and no further update or rendering occurs.
2. **Given** a stopped runtime, **When** its state is queried, **Then** a stopped state is reported.
3. **Given** a stop request, **When** it completes, **Then** scheduling resources are released.
4. **Given** a stopped runtime, **When** start is attempted on that same instance, **Then** the request is rejected and a new or reinitialized instance is required.

---

### User Story 6 - Observe Runtime Information (Priority: P2)

As a game developer, I want read-only access to runtime information, so that I can
monitor execution without mutating internals.

**Why this priority**: P2 because diagnostics improve usability and debugging but do
not block basic game execution.

**Independent Test**: Query all documented runtime values during execution and
confirm they are observable, current, and not externally writable.

**Acceptance Scenarios**:

1. **Given** an active runtime, **When** diagnostics are read, **Then** lifecycle state, frame number, delta time, elapsed runtime, current and target frame rates, and surface dimensions are available.
2. **Given** a diagnostic value, **When** a consumer attempts to modify it, **Then** the modification is ignored and the snapshot remains unchanged.
3. **Given** diagnostic collection is enabled, **When** cycles execute, **Then** diagnostics add under 1 percent of frame time.

---

### User Story 7 - Dispose Runtime Resources (Priority: P2)

As a game developer, I want an explicit disposal operation, so that I can retire an
engine instance without leaking callbacks or event subscriptions.

**Why this priority**: P2 because resource cleanup is required for long-lived host
applications but is separate from basic lifecycle control.

**Independent Test**: Dispose a runtime from running, paused and stopped states and
verify execution ends and all registered resources are released.

**Acceptance Scenarios**:

1. **Given** a runtime in any non-disposed state, **When** dispose is called, **Then** all registered callbacks and event subscriptions are released.
2. **Given** a disposed runtime, **When** any lifecycle operation is attempted, **Then** the operation is rejected with an actionable error.
3. **Given** disposal during active execution, **When** it completes, **Then** no additional cycles run.

---

### User Story 8 - Handle Browser Visibility Changes (Priority: P3)

As a game developer, I want the engine to respond predictably when the host tab
becomes hidden or visible, so that games do not behave erratically after inactivity.

**Why this priority**: P3 because it refines behavior for a specific environment event
after the core lifecycle is proven.

**Independent Test**: Toggle visibility while running, paused and with background
execution enabled or disabled, then verify the configured policy is applied.

**Acceptance Scenarios**:

1. **Given** automatic suspension is enabled and a runtime is running, **When** the document becomes hidden, **Then** execution is suspended.
2. **Given** a runtime was suspended by hiding, **When** the document becomes visible, **Then** its prior execution state is restored.
3. **Given** a runtime was manually paused, **When** the document becomes visible, **Then** it remains paused.
4. **Given** background execution is configured to continue, **When** the document becomes hidden, **Then** suspension is not applied.
5. **Given** a disposed runtime, **When** visibility changes occur, **Then** no listener remains registered.

---

### Edge Cases

- Missing, invalid or already-disposed rendering surface supplied at initialization.
- Unsupported configuration values with and without documented fallback behavior.
- Lifecycle calls in invalid order, including start before initialize, resume when not paused, and operations after dispose.
- Rapid alternating pause and resume requests within a single frame.
- Tab inactivity long enough to produce an unbounded elapsed time; delta time MUST be capped at 250 milliseconds.
- Visibility change arriving while the runtime is manually paused rather than running.
- Disposal requested from inside an update or render hook.
- Restart attempts on a STOPPED instance MUST be rejected; a new or reinitialized instance is required.
- Clock or scheduler anomalies that report repeated or non-monotonic timestamps.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The engine MUST provide a documented public entry point for creating managed Engine Instances.
- **FR-002**: The engine MUST support an explicit initialization operation whose synchronization contract is documented.
- **FR-003**: The engine MUST validate configuration, supply documented defaults including a target frame rate of 60 frames per second, and apply documented fallbacks or rejections for invalid values.
- **FR-004**: The engine MUST expose the lifecycle states CREATED, INITIALIZED, RUNNING, PAUSED, STOPPED and DISPOSED, and MUST reject invalid transitions with an actionable error.
- **FR-005**: The engine MUST implement a centralized Game Loop synchronized with the browser's native frame scheduling facility.
- **FR-006**: The engine MUST expose a time service that produces frame timing from a monotonic high-resolution source, expresses delta time in seconds, and caps delta time at 250 milliseconds after inactivity.
- **FR-007**: The engine MUST provide defined update and render extension points and MUST NOT embed game-specific behavior in the core.
- **FR-008**: The engine MUST manage rendering through a replaceable abstraction whose initial implementation provides a 2D canvas rendering surface.
- **FR-009**: The engine MUST report initialization errors, invalid state transitions and runtime failures through one consistent error mechanism.
- **FR-010**: The engine MUST provide explicit disposal that releases registered resources and prevents further execution.
- **FR-011**: The engine MUST expose read-only runtime information covering lifecycle state, frame number, delta time, elapsed runtime, current frame rate, target frame rate and surface dimensions, with diagnostic overhead under 1 percent of frame time.
- **FR-012**: The engine MUST support a configurable background execution policy that suspends and restores execution on document visibility changes.
- **FR-013**: The initial engine core MUST NOT require external runtime dependencies.
- **FR-014**: Core responsibilities MUST be separated into modules that are independently testable.
- **FR-015**: The core execution path MUST avoid unnecessary allocations and expensive per-frame work.
- **FR-016**: Frame timing and update invocation MUST follow deterministic rules suitable for automated verification.
- **FR-017**: A STOPPED instance MUST be terminal; starting it again MUST be rejected, and running again requires a new or reinitialized instance.
- **FR-018**: The development environment MUST be defined by Docker Compose and MUST provide automated tests and the static demo server without requiring a host Node.js installation.

### Key Entities *(include if feature involves data)*

- **Engine Instance**: A managed runtime bound to a rendering surface, responsible for lifecycle state and execution scheduling.
- **Configuration**: The startup options with documented defaults, validation rules and fallback behavior.
- **Lifecycle State**: The current condition of an instance, drawn from the six defined states and governing permitted operations.
- **Frame Timing Record**: The per-cycle values for delta time, elapsed runtime and frame number used by the runtime and diagnostics.
- **Runtime Diagnostics**: The read-only observable view of execution metrics and configuration-derived values.
- **Rendering Contract**: The boundary through which drawing is performed, independent of game logic and replaceable by another backend.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A developer can create, configure, initialize and start a runtime from documented information in under 5 minutes without external runtime dependencies.
- **SC-002**: 100% of the six documented lifecycle states and their defined valid transitions behave as specified in automated verification.
- **SC-003**: Across 100 consecutive start-pause-resume cycles, zero duplicate Game Loops are observed.
- **SC-004**: In 100% of observed cycles, update completes before rendering begins.
- **SC-005**: After at least 60 seconds of host inactivity, the first resumed delta time is at or below 250 milliseconds in 100% of trials.
- **SC-006**: After disposal, zero scheduled callbacks and zero lifecycle subscriptions remain active.
- **SC-007**: A minimal demonstration completes initialize, start, pause, resume, stop and dispose with no unhandled errors in 100% of runs.
- **SC-008**: In 100% of attempted external writes to runtime diagnostics, the internal state is unchanged.
- **SC-009**: Over a 10,000-cycle soak run, diagnostic collection adds under 1 percent of frame time and the 95th percentile frame delta stays within 2 milliseconds of the target frame interval.
- **SC-010**: At least 90% of developers in a walkthrough complete the full lifecycle without consulting internal implementation details.
- **SC-011**: On a clean host with only Docker and Docker Compose available, `docker compose up --build engine-demo` serves the demo and `docker compose run --rm engine-tests npm test` passes in 100% of trials.

## Assumptions

- Target users are game developers working in modern browser environments.
- The development host provides Docker and Docker Compose; Node.js runs inside the Compose-defined container, not on the host.
- The initial target environment provides a native 2D rendering surface, ES modules and browser frame scheduling.
- Automatic startup is disabled by default; execution begins only after an explicit start request.
- The default target frame rate is 60 frames per second when no override is supplied.
- Exact public signatures and initialization synchronization are reserved for technical planning and MUST be documented there; a stopped instance is terminal and cannot be restarted.
- Invalid configuration values are rejected with an actionable error unless a fallback is explicitly documented.
- Delta time is measured in seconds and capped at 250 milliseconds, or 0.25 seconds, after inactivity.
- Default visibility policy suspends execution when hidden and restores the prior state when visible, except when execution was manually paused.
- The following capabilities are outside this feature and will be specified independently: entity-component systems, scene management, game objects, physics, collision detection, sprites, animation, input, asset loading, audio, particles, networking and visual editors.
- Runtime diagnostics are observational and add under 1 percent of frame time during normal execution.
- Core responsibilities are separated so lifecycle, configuration, timing and rendering boundaries can be verified independently.
