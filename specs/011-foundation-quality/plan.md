# Plan: Foundation Quality and Roadmap Alignment

## Phases

### Phase 0 — Ground truth and spec artifacts
- Finish drafting `specs/011-foundation-quality/*` (`spec.md`, `checklists/requirements.md`, `research.md`, `plan.md`, `quickstart.md`, `tasks.md`).
- Draft the remaining `specs/012-*` through `specs/023-*` scaffolds per the approved scopes.

### Phase 1 — Quality scripts and validation commands
- Add `scripts/lint.js` with trailing whitespace checks, `node --check` for `.js`, and zero-runtime-dependency verification.
- Add `scripts/build.js` to copy `src/`, `examples/`, `docs/`, `README.md`, and `package.json` into a clean `dist/`.
- Update `package.json` scripts to `lint`, `build`, and `validate`.
- Add Docker-backed smoke commands in `quickstart.md`.

### Phase 2 — CI workflow
- Add `.github/workflows/ci.yml` running Node 20, lint, full tests, and build with no dependency install.
- Keep the workflow aligned with the Docker/test commands already documented.

### Phase 3 — Roadmap and ADR backfill
- Update `roadmap.md` Section 11, milestone status, traceability matrix, and governance notes to match the repository state.
- Add missing ADRs in `docs/adr/` for implemented features and the foundation-quality decision.

### Phase 4 — Documentation and final validation
- Update `README.md` with a roadmap alignment section and ADR index.
- Run `docker compose run --rm engine-tests npm run validate` and fix any regressions.

## File-level targets

- `package.json`
- `scripts/lint.js`
- `scripts/build.js`
- `.github/workflows/ci.yml`
- `roadmap.md`
- `README.md`
- `docs/adr/0001-*.md` through `docs/adr/0011-foundation-quality.md`
- `specs/011-foundation-quality/*`

## Test strategy

- Write or update tests for script behavior and documentation invariants where practical.
- Validate behavior in Docker: targeted script smoke runs, full `npm test`, and `npm run validate`.

## Compatibility notes

- No changes to existing public APIs or engine runtime behavior.
- No runtime dependencies.
- Existing demo and spec artifacts remain valid unless explicitly updated.
