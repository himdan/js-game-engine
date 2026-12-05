# Tasks: Foundation Quality and Roadmap Alignment

## Phase 1: Setup

- [X] T001 Create `specs/011-foundation-quality/` artifacts: `spec.md`, `checklists/requirements.md`, `research.md`, `plan.md`, `quickstart.md`, `tasks.md`
- [X] T002 Draft remaining roadmap specs `012-event-system` through `023-production-readiness` with Spec Kit artifacts

## Phase 2: Foundational

- [X] T003 Add failing or baseline-informing smoke checks for lint/build expectations in Docker: `docker compose run --rm engine-tests node -e "..."` or equivalent documented checks
- [X] T004 Record the foundation-quality architecture decision in `docs/adr/0011-foundation-quality.md`

## Phase 3: User Story 1 — Honest Roadmap Status (P1)

- [X] T005 [US1] Update `roadmap.md` Section 11 with accurate current phase, milestone status, and next objective
- [X] T006 [US1] Add a Phase 0-12 traceability matrix mapping implemented specs and planned features
- [X] T007 [US1] Update milestone descriptions to mark complete/partial/not-started with explicit remaining gaps
- [X] T008 [US1] Validate roadmap markdown with `docker compose run --rm engine-tests node --check` is not applicable to markdown; use `git diff --check` and review

## Phase 4: User Story 2 — Repeatable Quality Gates (P1)

- [X] T009 [US2] Add `scripts/lint.js` using Node built-ins to check JS syntax, trailing whitespace, and zero runtime dependencies
- [X] T010 [US2] Add `scripts/build.js` to create a clean `dist/` copy of `src/`, `examples/`, `docs/`, `README.md`, and `package.json`
- [X] T011 [US2] Update `package.json` with `lint`, `build`, and `validate` scripts; keep `dependencies` empty
- [X] T012 [US2] Add `.github/workflows/ci.yml` to run lint, `npm test`, and build on push/pull_request with Node 20 and no install step
- [X] T013 [US2] Run `docker compose run --rm engine-tests npm run lint` and `docker compose run --rm engine-tests npm run build`
- [X] T014 [US2] Run `docker compose run --rm engine-tests npm test` and `docker compose run --rm engine-tests npm run validate`

## Phase 5: User Story 3 — Architecture Decision Record Coverage (P2)

- [X] T015 [US3] Backfill ADRs for implemented features `001`-`010` in `docs/adr/`
- [X] T016 [US3] Update `README.md` with roadmap alignment and ADR index

## Phase 6: Polish

- [X] T017 Run `docker compose run --rm engine-tests npm run validate` as final gate
- [X] T018 Run `git diff --check` and verify no unintended files were modified
- [X] T019 Mark all completed tasks `[X]` in `specs/011-foundation-quality/tasks.md`
