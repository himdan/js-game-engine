# Research and Decision Log: Engine Core and Lifecycle

All Technical Context unknowns are resolved below. Each entry records a decision,
its rationale, alternatives considered, and consequences, and serves as the
feature-level ADR log required by the constitution.

## R-001: Initialization contract

**Context**: The public initialization contract is unspecified, and future rendering
or asset backends may require asynchronous setup.

**Decision**: `initialize()` is asynchronous and returns `Promise<void>`; it resolves
only after configuration validation, environment checks and renderer setup complete.
It never starts the loop unless `autoStart` is explicitly true.

**Rationale**: Renderer acquisition and future asset-loading backends may require
asynchronous work. Choosing async now avoids a breaking contract change later, while
the explicit start rule preserves developer control.

**Alternatives considered**: Synchronous initialization is simpler but would force a
breaking change when async backends arrive; implicit auto-start was rejected because
the spec requires explicit startup.

**Consequences**: Consumers must `await initialize()`; tests can deterministically
await readiness and assert that no loop is active by default.

## R-002: Public API shape

**Context**: The spec requires a documented public surface but defers exact signatures
to technical planning.

**Decision**: Export an `Engine` class with `constructor(config)`, `initialize()`,
`start()`, `pause()`, `resume()`, `stop()`, `dispose()`, read-only `state`, and a
read-only `info` snapshot. Only `initialize()` is async; lifecycle controls are
synchronous.

**Rationale**: A single public class with explicit verbs matches the spec and keeps
the surface small and documentable.

**Alternatives considered**: Factory function or event-emitter-only control were
rejected as less discoverable and harder to document for a foundational library.

**Consequences**: The API contract is fixed in `contracts/engine-api.md`; no game logic
or rendering detail appears in the public surface.

## R-003: Frame scheduling and clock

**Context**: The loop must be synchronized with the browser and deterministic without
wall-clock drift.

**Decision**: Use `requestAnimationFrame` for scheduling and the timestamp supplied to
its callback as the monotonic high-resolution source. `performance.now()` is used only
to seed or reset timing references on start/resume.

**Rationale**: The rAF timestamp is already monotonic and aligned to the browser's
paint cycle, avoiding drift from calling the clock separately each frame.

**Alternatives considered**: `setTimeout`/`setInterval` were rejected due to jitter and
background throttling; `Date.now()` was rejected because it is not monotonic.

**Consequences**: The loop can be faked by injecting a frame scheduler and clock,
making phase order and duplicate-loop tests deterministic.

## R-004: Lifecycle transition rules

**Context**: The spec lists six states but leaves transition rules and restart
semantics unclear.

**Decision**: Allowed transitions are CREATED→INITIALIZED/DISPOSED,
INITIALIZED→RUNNING/DISPOSED, RUNNING→PAUSED/STOPPED/DISPOSED,
PAUSED→RUNNING/STOPPED/DISPOSED, and STOPPED→DISPOSED only. DISPOSED is terminal.
Every other transition throws an `INVALID_TRANSITION` error.

**Rationale**: This implements the clarified terminal-stop rule and the requirement
that invalid transitions produce actionable errors.

**Alternatives considered**: Silently ignoring invalid calls was rejected because it
hides developer mistakes; allowing restart from STOPPED was rejected by clarification.

**Consequences**: The state machine is a pure module with a complete transition table,
covered by unit tests for all valid and invalid edges.

## R-005: Configuration defaults and validation

**Context**: Configuration defaults and invalid-value behavior must be concrete and
documented.

**Decision**: Required `canvas` (element or selector); defaults `width: 1280`,
`height: 720`, `backgroundColor: "#000000"`, `targetFPS: 60`,
`rendering: { backend: "canvas2d" }`, `debug: false`, `autoStart: false`, and
`backgroundBehavior: "suspend"`. Non-positive or non-finite `targetFPS` falls back to 60
with a diagnostic; non-boolean `debug` falls back to false with a diagnostic. Invalid
`canvas`, dimensions, color, backend, unknown keys, or invalid `backgroundBehavior`
are rejected with `INVALID_CONFIG`.

**Rationale**: Strict rejection catches typos early, while the two documented fallbacks
satisfy the spec's fallback behavior without hiding serious mistakes.

**Alternatives considered**: Accepting all unknown keys was rejected as a source of
silent misconfiguration; rejecting every invalid value was rejected because the spec
explicitly allows documented fallbacks.

**Consequences**: Defaults, validation and fallback rules live in `config/` and are
documented in `contracts/configuration.md`.

## R-006: Renderer abstraction

**Context**: Rendering must be replaceable and kept out of game logic and the Engine
class.

**Decision**: Define a `Renderer` contract with `initialize`, `resize`, `beginFrame`,
`endFrame` and `dispose`. `Canvas2DRenderer` is the initial adapter. The Engine calls
only these methods and never touches a 2D context directly.

**Rationale**: Satisfies renderer-independence and keeps game logic free of backend
details; future WebGL/WebGPU backends can implement the same contract.

**Alternatives considered**: Direct Canvas usage inside Engine was rejected by
constitution Principle 4; a global renderer singleton was rejected because it breaks
independent instances.

**Consequences**: Rendering can be replaced or faked in tests without changing core
lifecycle code.

## R-007: Error mechanism

**Context**: Initialization, transition and runtime failures need one testable reporting
mechanism.

**Decision**: All failures use `EngineError` with `code`, `message`, `phase` and
`details`. Codes: `INVALID_CONFIG`, `INITIALIZATION_FAILED`, `INVALID_TRANSITION`,
`RUNTIME_FAILURE`, `DISPOSED`. Initialization rejects with it; later failures throw it.

**Rationale**: One mechanism makes error handling testable and gives developers
actionable diagnostics as required by FR-009.

**Alternatives considered**: Console-only warnings or mixed error types were rejected
as untestable and inconsistent.

**Consequences**: Tests assert on stable error codes rather than message text.

## R-008: Diagnostics snapshot

**Context**: Runtime information must be observable but not mutable by consumers.

**Decision**: `engine.info` returns a frozen snapshot containing `state`, `frameNumber`,
`deltaTime`, `elapsedRuntime`, `fps`, `targetFPS`, `canvasWidth` and `canvasHeight`.
It is refreshed once per frame; writes cannot affect internal state.

**Rationale**: Read-only snapshots satisfy FR-011 and SC-008 while keeping overhead
predictable.

**Alternatives considered**: A live mutable object was rejected because consumers could
corrupt internal state; getter-per-field was rejected as harder to snapshot atomically.

**Consequences**: The under-1-percent overhead budget is verified by comparing soak runs
with diagnostics enabled and disabled.

## R-009: Visibility policy

**Context**: Tab visibility changes must not cause surprising game-state changes.

**Decision**: A `VisibilityController` listens for `visibilitychange` and reads
`document.hidden`. With `backgroundBehavior: "suspend"`, hiding a RUNNING instance
records an auto-suspended flag and pauses it; becoming visible resumes only when that
flag is set. Manual pauses are preserved. `"continue"` disables suspension. The
listener is removed on dispose.

**Rationale**: Implements US-008 without surprising developers by resuming a game they
paused manually.

**Alternatives considered**: Always resuming on visible was rejected because it would
override manual pause; ignoring visibility entirely was rejected by the spec.

**Consequences**: Fake document events make all five visibility acceptance scenarios
deterministic in integration tests.

## R-010: Testing strategy

**Context**: Automated lifecycle and timing tests must run without external
dependencies.

**Decision**: Use Node.js 20+ built-in `node:test` and `node:assert`. Inject fakes for
clock, frame scheduler, rendering surface and document into core modules during tests.
The browser demo provides end-to-end validation; no external test dependency is added.

**Rationale**: Keeps the initial core dependency-free while still allowing automated,
deterministic verification of lifecycle, timing and cleanup behavior.

**Alternatives considered**: Playwright or Jest were rejected for this milestone because
they add external dependencies without being required to validate core logic; manual-only
testing was rejected because acceptance criteria require automation.

**Consequences**: Fakes live under `tests/fakes/` and are not part of the public API.

## R-011: Browser support and feature detection

**Context**: Modern-browser support and graceful failure need a concrete detection
strategy.

**Decision**: Target the last two stable versions of Chrome, Edge, Firefox and Safari.
At initialization, detect ES modules, Canvas 2D context, `requestAnimationFrame`,
`performance.now` and `document.visibilityState`; report `INITIALIZATION_FAILED` with a
named missing capability. No polyfills are bundled.

**Rationale**: Matches the "modern browsers" assumption and fails gracefully instead of
producing obscure runtime errors.

**Alternatives considered**: Supporting legacy browsers or bundling polyfills was
rejected as premature scope expansion.

**Consequences**: Feature detection is centralized in `platform/BrowserEnvironment.js`.

## R-012: Packaging and module layout

**Context**: The library must be consumable without a build step or runtime
dependencies.

**Decision**: A single ES module package with a public entry at `src/index.js` and no
build step. Internal modules are grouped by concern under `src/`; tests and the demo
live outside the runtime tree.

**Rationale**: Native ES modules satisfy the no-dependency constraint and keep the
library directly consumable by browser projects.

**Alternatives considered**: A bundler or monorepo was rejected as unnecessary for the
first milestone.

**Consequences**: Consumers import from the package entry; internal paths are not part
of the public contract.

## R-013: Stop and disposal semantics

**Context**: Stop and dispose must not leak callbacks or permit ambiguous reuse.

**Decision**: `stop()` cancels the pending frame, releases scheduling state and moves
to terminal STOPPED. `dispose()` works from any non-DISPOSED state, cancels scheduling,
removes visibility listeners, calls `renderer.dispose()` and moves to DISPOSED. All later
operations throw `INVALID_TRANSITION` (or `DISPOSED` for explicit disposal checks).

**Rationale**: Implements the clarified terminal-stop rule and the no-leak success
criterion.

**Alternatives considered**: Reusing a stopped instance was rejected by clarification;
partial cleanup was rejected because it leaks callbacks or listeners.

**Consequences**: SC-006 can be verified by counting active callbacks and listeners.

## R-014: Delta time cap

**Context**: Long inactivity can produce unbounded elapsed time after resume.

**Decision**: `TimeService.tick(timestamp)` computes delta in seconds from the last
timestamp and clamps it to 0.25 seconds. First frame after start/resume yields delta 0
because the reference is reset. Elapsed runtime accumulates clamped deltas.

**Rationale**: Prevents large simulation jumps after tab inactivity while preserving
elapsed-time-based updates.

**Alternatives considered**: Accumulating real wall-clock time was rejected because it
can produce unbounded jumps; fixed frame duration was rejected by Constitution
Principle 5.

**Consequences**: SC-005 becomes directly testable with a fake clock jump greater than
60 seconds.

## R-015: ADR handling

**Context**: Governance requires ADRs for significant decisions.

**Decision**: These research entries are the feature-level ADRs. Significant decisions
record context, decision, alternatives and consequences in one place.

**Rationale**: Satisfies the constitution's ADR requirement without creating a separate
document set before implementation.

**Alternatives considered**: Deferring ADRs entirely was rejected by governance;
duplicating them into another directory was rejected as needless duplication.

**Consequences**: Future plan or implementation changes must update the affected entry
or add a new numbered decision.

## R-016: Local static server

**Context**: Browser ES module demos require HTTP, but the project must remain a
zero-dependency JavaScript stack with no build step.

**Decision**: Provide `scripts/serve.js` using only `node:http`, `node:fs` and
`node:path`, exposed as `npm run serve`. No Python or npm server package is required.

**Rationale**: Keeps browser validation inside the same Node.js toolchain used for
unit and integration tests while preserving the no-runtime-dependency constraint.

**Alternatives considered**: `python3 -m http.server` was rejected because it
introduces a non-JavaScript host tool; `npx serve` and `http-server` were rejected
because they add external dependencies; `file://` was rejected because browsers block
native ES module loading from it.

**Consequences**: Browser validation requires only Docker and Docker Compose on the
host; T002 owns the `serve` script and server implementation, and T003 owns the container
definition that invokes them.

## R-017: Containerized development environment

**Context**: Development and validation must be reproducible across hosts without
requiring developers to install or manage a host Node.js toolchain.

**Decision**: Provide a `Dockerfile` based on Node.js 20+, a `compose.yaml` with
`engine-tests` and `engine-demo` services, and a `.dockerignore`. All setup, test and
demo commands run through Docker Compose.

**Rationale**: Matches the requirement that Docker Compose is the development
environment while preserving the zero-runtime-dependency and no-build-step design.

**Alternatives considered**: A host Node.js installation was rejected because it is
not reproducible across hosts; `npx` server packages were rejected as external
dependencies; per-developer manual setup was rejected as inconsistent.

**Consequences**: Host prerequisites are Docker and Docker Compose only; `quickstart.md`
uses Compose commands; T003 owns the container files and T004 documents them.
