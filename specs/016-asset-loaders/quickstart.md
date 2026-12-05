# Quickstart: Asset Loaders

## Prerequisites

- Docker and Docker Compose
- Run commands from repository root

## Targeted tests

```sh
docker compose run --rm engine-tests node --test tests/unit/asset.test.js tests/unit/asset-loaders.test.js tests/unit/asset-dependencies.test.js tests/unit/asset-errors.test.js
docker compose run --rm engine-tests node --test tests/integration/asset-engine.test.js tests/integration/asset-soak.test.js
```

## Full validation

```sh
docker compose run --rm engine-tests npm test
```

Additionally verify no DOM/network references in core:

```sh
docker compose run --rm engine-tests node scripts/lint.js
```

## Expected outcomes

- Image, audio descriptor, and JSON loaders succeed with fake capabilities and preserve 007 handles/states.
- Duplicate requests reuse cached/in-flight entries; progress snapshots are frozen and deterministic.
- Dependency cycles/missing dependencies reject atomically.
- Failures map to stable `AssetError` codes; 007 suites pass unchanged; no runtime dependencies.
