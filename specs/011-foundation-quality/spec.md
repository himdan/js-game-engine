# Feature Specification: Foundation Quality and Roadmap Alignment

**Feature Branch**: `011-foundation-quality`
**Input**: User description: "Apply the roadmap recommendations: reconcile the stale roadmap status, backfill foundation quality gates (lint, build, CI), and record the architecture decisions already made."

## User Scenarios and Testing

### User Story 1 — Honest Roadmap Status (Priority: P1)

A maintainer opens `roadmap.md` and sees the true implementation state instead of the stale "Phase 0 / no milestones" status. Each milestone is marked complete, partial, or not started with evidence, and each roadmap phase traces to the Spec Kit feature that implements it.

**Why this priority**: Roadmap governance makes this document the single source of truth. A stale status blocks every later planning decision.

**Independent Test**: Read `roadmap.md`; verify Section 11 reflects the actual implemented subsystems and that a traceability matrix maps Phases 0-12 to specs `001`-`010` plus the remaining planned features.

**Acceptance Scenarios**:

1. **Given** the current repository, **When** a maintainer reads the roadmap status, **Then** it reports Phases 1-6 and 9 as substantially implemented with explicit partial gaps, and Phases 7, 8, 10, 11 as not started.
2. **Given** the roadmap traceability matrix, **When** a developer looks up a phase, **Then** they find the corresponding spec directory or an explicit planned feature identifier.

### User Story 2 — Repeatable Quality Gates (Priority: P1)

A contributor runs one command to validate syntax, style invariants, zero runtime dependencies, and the full test suite without installing any package.

**Why this priority**: The project promises zero runtime dependencies and Docker-only validation; these constraints must be machine-checkable.

**Independent Test**: Run `npm run lint`, `npm run build`, `npm test`, and `npm run validate` inside the engine-tests container; all must exit zero and produce no runtime dependency installation.

**Acceptance Scenarios**:

1. **Given** the repository, **When** `npm run lint` runs, **Then** every tracked JavaScript file passes `node --check`, has no trailing whitespace, and contains no runtime dependency imports.
2. **Given** `npm run build`, **When** it completes, **Then** `dist/` contains a browser-servable copy of `src/`, `examples/`, `docs/`, `README.md`, and `package.json`.
3. **Given** `npm run validate`, **When** it completes, **Then** lint, full tests, and build all pass in sequence.
4. **Given** the CI workflow, **When** a push or pull request occurs, **Then** the same lint/test/build commands run with Node 20 and no dependency install step.

### User Story 3 — Architecture Decision Record Coverage (Priority: P2)

A developer can find a concise ADR for each major subsystem already implemented, plus an ADR explaining the foundation-quality backfill.

**Why this priority**: Governance requires major architectural decisions to be recorded separately from specs.

**Independent Test**: Verify `docs/adr/` contains records for features `001`-`010` and the foundation-quality decision.

**Acceptance Scenarios**:

1. **Given** `docs/adr/`, **When** a developer lists its files, **Then** every implemented feature has a corresponding ADR.
2. **Given** any ADR, **When** read, **Then** it states context, decision, consequences, and compatibility notes without duplicating the full spec.

### Edge Cases

- Trailing whitespace or syntax errors in existing files must fail lint rather than be silently ignored.
- `dist/` must be reproducible after deletion.
- CI must not rely on `npm install`; the project has no dependencies.
- Roadmap updates must not change existing feature behavior.

## Requirements

- **FR-001**: The roadmap MUST replace the stale Section 11 with an accurate current phase, milestone status table, and next objective.
- **FR-002**: The roadmap MUST include a traceability matrix from Phases 0-12 to implemented specs or explicitly planned feature identifiers.
- **FR-003**: `package.json` MUST expose `lint`, `build`, and `validate` scripts in addition to `test` and `serve`.
- **FR-004**: `scripts/lint.js` MUST verify JavaScript syntax, absence of trailing whitespace, and zero runtime dependencies using only Node built-ins.
- **FR-005**: `scripts/build.js` MUST create a clean `dist/` containing `src/`, `examples/`, `docs/`, `README.md`, and `package.json`.
- **FR-006**: A GitHub Actions workflow MUST run lint, full tests, and build on push and pull request using Node 20 and no dependency installation.
- **FR-007**: `docs/adr/` MUST contain concise ADRs for implemented features `001`-`010` and the foundation-quality backfill.
- **FR-008**: `README.md` MUST include a roadmap alignment section pointing to `roadmap.md` and the ADR index.
- **FR-009**: The project MUST continue to have zero runtime dependencies and use only built-in Node modules in scripts.
- **FR-010**: All existing and new unit/integration tests MUST pass in Docker.

## Success Criteria

- **SC-001**: `npm run validate` exits zero from a clean checkout inside the engine-tests container.
- **SC-002**: `npm run build` creates a complete `dist/` tree from an empty `dist/` directory.
- **SC-003**: The roadmap status no longer claims Phase 0 is active.
- **SC-004**: Every roadmap phase has a traceability entry.
- **SC-005**: All implemented features have an ADR.
- **SC-006**: `package.json` declares no runtime dependencies and the full Docker suite passes.

## Assumptions

- Browser-native ES modules need no bundler; `build` is a deterministic copy/publish step.
- CI runs in GitHub Actions with Node 20; no `npm install` is needed.
- Documentation-only roadmap changes do not require versioning of public APIs.

## Scope

In scope: roadmap documentation, quality scripts, CI workflow, ADR backfill, README alignment, tests for the new scripts and documentation invariants.

Out of scope: implementation of the remaining roadmap subsystems themselves; those receive separate feature specs.
