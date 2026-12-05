# Quickstart: Foundation Quality and Roadmap Alignment

## Prerequisites

- Docker and Docker Compose
- Run commands from repository root

## Targeted checks

```sh
docker compose run --rm engine-tests node --check scripts/lint.js
docker compose run --rm engine-tests node --check scripts/build.js
docker compose run --rm engine-tests npm run lint
docker compose run --rm engine-tests npm run build
```

## Full validation

```sh
docker compose run --rm engine-tests npm test
docker compose run --rm engine-tests npm run validate
```

## Expected outcomes

- `lint` passes with zero trailing whitespace, valid JavaScript syntax, and zero runtime dependencies.
- `build` creates a clean `dist/` tree containing `src/`, `examples/`, `docs/`, `README.md`, and `package.json`.
- `roadmap.md` reports accurate milestone status and a Phase 0-12 traceability matrix.
- `docs/adr/` contains concise ADRs for implemented features and foundation quality.
- No new runtime dependencies and no engine behavior regressions.
