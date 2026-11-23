# Engine Core and Lifecycle

Dependency-free JavaScript HTML5 game engine core. It provides initialization,
configuration, a six-state lifecycle, a browser-synchronized Game Loop, time and
diagnostics services, a replaceable renderer boundary, visibility handling, and
explicit disposal.

## Development environment

Docker Engine with the Docker Compose plugin is the supported development
environment. Node.js 20+ runs inside the container; no host Node.js installation
is required.

```sh
docker compose run --rm engine-tests npm test
docker compose up --build engine-demo
```

Open <http://localhost:8080/examples/minimal-demo/> while `engine-demo` is running.

Run the soak test with:

```sh
docker compose run --rm engine-tests node --test tests/integration/soak.test.js
```

## Public API

```javascript
import { Engine, EngineError, LifecycleState } from './src/index.js';

const engine = new Engine({ canvas: '#game-canvas' });
await engine.initialize();
engine.setUpdateHook((timing) => updateGame(timing.deltaTime));
engine.setRenderHook(() => {});
engine.start();
engine.pause();
engine.resume();
engine.stop();
engine.dispose();
```

Failures are reported as `EngineError` values with stable codes from
[`contracts/lifecycle.md`](specs/001-engine-core-lifecycle/contracts/lifecycle.md).
The full public surface is defined in
[`contracts/engine-api.md`](specs/001-engine-core-lifecycle/contracts/engine-api.md).

## Documentation

- [Feature specification](specs/001-engine-core-lifecycle/spec.md)
- [Implementation plan](specs/001-engine-core-lifecycle/plan.md)
- [Quickstart and validation guide](specs/001-engine-core-lifecycle/quickstart.md)
- [Task list](specs/001-engine-core-lifecycle/tasks.md)
