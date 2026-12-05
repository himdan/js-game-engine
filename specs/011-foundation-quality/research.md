# Research: Foundation Quality and Roadmap Alignment

## Decisions

1. **Use Node built-ins for quality scripts.** `node --check`, `node:fs`, and `node:path` cover syntax, tree copying, and invariant checks without adding dependencies.
2. **Copy-based production build.** Browser-native ES modules require no bundler; `scripts/build.js` produces a clean `dist/` tree that preserves relative imports.
3. **CI runs the same commands as developers.** GitHub Actions uses Node 20 and executes `npm run lint`, `npm test`, and `npm run build` with no install step.
4. **Roadmap status is evidence-based.** Milestones are marked complete only when roadmap acceptance criteria are satisfied; partial statuses list the remaining gaps.
5. **Traceability lives in `roadmap.md`.** A matrix maps Phases 0-12 to implemented specs `001`-`010` or planned feature identifiers.
6. **ADRs are concise.** One ADR per implemented feature plus the foundation-quality decision records context, decision, consequences, and compatibility; detailed requirements stay in specs.
7. **Documentation changes are non-behavioral.** Roadmap/README/ADR updates do not alter public APIs or engine behavior.
8. **Docker remains the validation boundary.** All tests and script smoke checks run through `docker compose run --rm engine-tests ...`.
