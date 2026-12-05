# Quickstart: Rendering Extensions

## Prerequisites

- Docker and Docker Compose
- Run commands from repository root

## Targeted tests

```sh
docker compose run --rm engine-tests node --test tests/unit/render-validation.test.js tests/unit/render-math.test.js tests/unit/render.test.js
docker compose run --rm engine-tests node --test tests/integration/render-engine.test.js tests/integration/render-camera.test.js
```

## Full validation

```sh
docker compose run --rm engine-tests npm test
```

## Expected outcomes

- 010-style renderables behave identically with default extended fields.
- SPRITE requires valid frame rectangles and uses the same image source rules as 010 IMAGE.
- Invalid opacity/scale/rotation/frame values reject atomically with stable `RenderError` codes.
- Draw commands include documented extended fields; Canvas2D rendering applies transforms and opacity deterministically.
- No runtime dependencies added; existing 010 tests remain passing.
