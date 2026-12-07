# Engine Core and Lifecycle

Dependency-free JavaScript HTML5 game engine core. It provides initialization,
configuration, a six-state lifecycle, a browser-synchronized Game Loop, time and
diagnostics services, a replaceable renderer boundary, visibility handling, and
explicit disposal.

Core optional subsystems (all public-API, dependency-free, deterministic where applicable):
- **Input**: frozen per-cycle action snapshots with once-only press/release edges.
- **Scenes**: flat registry with one active scene receiving update/render notifications per frame.
- **Entities/Components**: opaque entities with developer-owned named components and explicit release.
- **Transforms**: local position/rotation/scale, ordered parent/child hierarchy, frozen world snapshots.
- **Camera/Viewport**: orthographic 2D cameras, bounds, world/screen point conversion.
- **Events**: bounded FIFO frozen event queue with explicit snapshot/drain/clear (no callbacks).
- **Assets**: opaque load requests with caller-delivered completion/failure and frozen diagnostics; additive loader adapters use injected capabilities (no DOM/network in core).
- **Physics/Collision**: explicit fixed-step 2D colliders, response, queries, layers/masks, triggers, optional event publication.
- **Rendering**: deterministic renderables (world/screen), camera projection, frozen draw commands/diagnostics.

## Development environment

Docker Engine with the Docker Compose plugin is the supported development
environment. Node.js 20+ runs inside the container; no host Node.js installation
is required.

```sh
docker compose run --rm engine-tests npm test
docker compose up --build engine-demo
```

Open <http://localhost:8080/> while `engine-demo` is running. Available demos:

- Minimal: <http://localhost:8080/examples/minimal-demo/>
- Input: <http://localhost:8080/examples/input-demo/>
- Scene: <http://localhost:8080/examples/scene-demo/>
- Entity/Component: <http://localhost:8080/examples/entity-demo/>
- Transform: <http://localhost:8080/examples/transform-demo/>
- Camera/Viewport: <http://localhost:8080/examples/camera-demo/>
- Asset Loading: <http://localhost:8080/examples/asset-demo/>
- Physics/Collision: <http://localhost:8080/examples/physics-demo/>
- Rendering: <http://localhost:8080/examples/render-demo/>
- MVP Game (017, public-API integration): <http://localhost:8080/examples/mvp-game/>

Run the soak tests with:

```sh
docker compose run --rm engine-tests node --test tests/integration/soak.test.js
docker compose run --rm engine-tests node --test tests/integration/input-soak.test.js
docker compose run --rm engine-tests node --test tests/integration/scene-soak.test.js
docker compose run --rm engine-tests node --test tests/integration/camera-soak.test.js
docker compose run --rm engine-tests node --test tests/integration/asset-soak.test.js
docker compose run --rm engine-tests node --test tests/integration/physics-soak.test.js
docker compose run --rm engine-tests node --test tests/integration/render-soak.test.js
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

## Input System

Bindings are plain data with no game-specific defaults. Attach one controller to the
engine before initialization; the engine maps its lifecycle to the controller and
calls `beginCycle()` before each update hook. Game logic reads only the frozen snapshot.

```javascript
import { Engine, InputController } from './src/index.js';

const input = new InputController({
  surface: canvasSurface,
  bindings: {
    actions: { jump: ['KeyW', 'button:0'] },
    keyboardOnly: []
  }
});

const engine = new Engine({ canvas: '#game-canvas' });
engine.attachInput(input);
await engine.initialize();
engine.setUpdateHook(() => {
  if (input.snapshot.actions.jump.pressed) jump();
});
engine.setRenderHook(() => {});
engine.start();
```

Bindings can be exported, changed, or imported atomically:

```javascript
const saved = input.exportBindings();
input.setBindings({ actions: { jump: ['Space'] }, keyboardOnly: ['jump'] });
input.importBindings(saved); // invalid data leaves current bindings unchanged
```

A snapshot contains `state`, `cycleNumber`, `actions`, `pointer` and `touches`. Each
action reports `active`, `pressed` and `released`; edges are delivered once per cycle
and cleared after publication. Lifecycle states are `DETACHED`, `ACTIVE`, `SUSPENDED`
and `DISPOSED`. Failures use `InputError` with stable codes from
[`contracts/errors.md`](specs/002-input-system/contracts/errors.md). The public surface
is defined in [`contracts/input-api.md`](specs/002-input-system/contracts/input-api.md).

## Scene Management

Scenes are opaque named containers whose behavior is supplied through injected
notifications. Register scenes before `initialize()`, attach one manager to the engine,
and activate a scene once the engine is running. Only the active scene receives
`onUpdate(timing)` and `onRender(timing)` each frame; a switch calls `onExit` on the
outgoing scene before `onEnter` on the incoming one.

```javascript
import { Engine, Scene, SceneManager } from './src/index.js';

const manager = new SceneManager();
const title = new Scene('title', {
  onEnter: () => {},
  onExit: () => {},
  onUpdate: (timing) => updateTitle(timing.deltaTime),
  onRender: () => drawTitle(),
  onDispose: () => {}
});
const play = new Scene('play', { onUpdate: updatePlay, onRender: drawPlay });

manager.register(title); // names are unique, non-empty and trimmed
manager.register(play);
const engine = new Engine({ canvas });
engine.attachScenes(manager);
await engine.initialize(); // attaches the manager without any scene notification
manager.activate('title'); // first activation; later switches exit before entering
engine.start();

manager.activate('play'); // only play receives updates from the next frame onward
engine.pause(); // manager suspends; activation rejects SCENE_PAUSED
engine.resume(); // same scene returns without another onEnter
engine.dispose(); // stops the loop, disposes every scene exactly once
```

Manager states are `DETACHED`, `ACTIVE`, `SUSPENDED` and `DISPOSED`; scene states are
`REGISTERED`, `ACTIVE`, `SUSPENDED` and `DISPOSED`. Entering a scene that fails rolls back
atomically to the previous scene, while update, render and disposal callback failures are
contained to the frame or disposal call. Nested mutating calls made from a scene
notification reject with `REENTRANT_NOTIFICATION`. Failures use `SceneError` with stable
codes from [`contracts/errors.md`](specs/003-scene-management/contracts/errors.md).

Diagnostics stay on `engine.scenes.diagnostics` (never in `engine.info`). The frozen
snapshot exposes `state`, `sceneNames`, `activeScene`, `lastTransition` and
`lastNotificationFailure`; reading it never triggers a notification or changes state,
and it remains readable after disposal. The full surface is defined in
[`contracts/scene-api.md`](specs/003-scene-management/contracts/scene-api.md).

## Entity/Component System

Entities are opaque identities created by an `EntityManager`; the engine never defines game
components or component semantics. Attach one manager before `initialize()`, then create
entities and compose them from developer-owned, non-null objects. A component may expose
`release(context)` or `dispose(context)`, which runs exactly once when that component is
replaced, removed, destroyed with its entity, or disposed with its manager.

```javascript
import { Engine, EntityManager } from './src/index.js';

const entities = new EntityManager();
const engine = new Engine({ canvas });
engine.attachEntities(entities);
await engine.initialize(); // attaches the manager without changing any entity

const player = entities.createEntity(); // e1
entities.attachComponent(player, 'position', { x: 10, y: 20 });
entities.attachComponent(player, 'health', {
  value: 100,
  release: ({ entityId, reason }) => console.log(entityId, reason)
});

for (const id of entities.query(['position', 'health'])) {
  console.log(id, entities.getComponent(id, 'position'));
}

entities.removeComponent(player, 'health'); // releases once with reason 'remove'
entities.destroyEntity(player); // releases remaining components with reason 'destroy'
engine.dispose(); // disposes the manager and any remaining entities once
```

Identities are manager-scoped strings (`e1`, `e2`, …) and are never reused. Query results are
frozen identity arrays in creation order; duplicate required names are normalized, and an
empty result is successful. Invalid targets, names, values and queries throw `EntityError`
with stable codes from `ENTITY_ERROR_CODES`. Frozen diagnostics live at
`entities.diagnostics` and `engine.entities.diagnostics`, never in `engine.info`. Engine
pause, resume and stop change only manager state; entities and components stay unchanged.

Validate the subsystem with the Docker environment:

```sh
docker compose run --rm engine-tests npm test
docker compose run --rm engine-tests node --test tests/integration/entity-soak.test.js
docker compose run --rm engine-tests node --test tests/integration/transform-soak.test.js
```

## Transform Management

Transforms are opaque records owned by one `TransformManager`; the engine never defines game
components or renders them. Register an entity identity or `Entity`, then read and replace local
position, rotation and scale independently. Rotation is in radians, composition applies scale →
rotation → translation, and scale is one finite non-zero uniform scalar. Local and world reads
return new deeply frozen snapshots with no matrix.

```javascript
import {
  Engine,
  EntityManager,
  TransformManager,
  TRANSFORM_ERROR_CODES
} from './src/index.js';

const entities = new EntityManager();
const transforms = new TransformManager();
const engine = new Engine({ canvas });
engine.attachEntities(entities);
engine.attachTransforms(transforms);
await engine.initialize(); // attaches both managers and wires the observer

const root = entities.createEntity(); // e1
const child = entities.createEntity(); // e2
transforms.register(root);
transforms.register(child);

transforms.setPosition(root, 10, 20);
transforms.setRotation(child, Math.PI / 4);
transforms.setScale(child, 2);
transforms.setParent(child, root); // local values stay unchanged

const local = transforms.getLocal(child); // frozen { position, rotation, scale }
const world = transforms.getWorld(child); // frozen snapshot; no matrix

try {
  transforms.setParent(root, child);
} catch (error) {
  if (error.code === TRANSFORM_ERROR_CODES.CYCLE_DETECTED) {
    // the existing hierarchy was not changed
  }
}

entities.destroyEntity(root); // direct children become roots with unchanged locals
engine.pause(); // transform manager suspends without changing spatial data
engine.resume();
engine.dispose(); // see "Engine disposal order" / Engine.dispose() for full subsystem order
```

Children are ordered by registration, not by when parent links were assigned. Manager states are
`DETACHED`, `ACTIVE`, `SUSPENDED` and `DISPOSED`; only `DISPOSED` is terminal. Rejections throw
`TransformError` with stable codes from `TRANSFORM_ERROR_CODES`, and failed operations leave
values and parent links unchanged. Diagnostics live at `transforms.diagnostics` and
`engine.transforms.diagnostics`, never in `engine.info`. The frozen snapshot exposes `state`,
`transformCount`, `transformIds`, `rootIds`, `relationships`, `lastOperation` and `lastFailure`,
and remains readable after disposal.

Validate the subsystem with:

```sh
docker compose run --rm engine-tests npm test
docker compose run --rm engine-tests node --test tests/integration/transform-soak.test.js
```

## Camera and Viewport

Cameras are opaque records owned by one `CameraManager`. Register an entity identity or `Entity`;
the first camera activates automatically and later registrations leave that selection unchanged.
A fresh camera has `position: { x: 0, y: 0 }`, `rotation: 0`, `zoom: 1`,
`viewport: { width: 1, height: 1 }` and `bounds: null`. Attach the manager before
`initialize()` to map engine lifecycle states and entity destruction to camera state.

```javascript
import {
  CameraManager,
  CAMERA_ERROR_CODES,
  Engine,
  EntityManager
} from './src/index.js';

const entities = new EntityManager();
const cameras = new CameraManager();
const engine = new Engine({ canvas });
engine.attachEntities(entities);
engine.attachCameras(cameras);
await engine.initialize();

const view = entities.createEntity();
const camera = cameras.register(view); // first registration becomes active
cameras.setViewport(camera, 640, 360);
cameras.setPosition(camera, 120, 80);
cameras.setRotation(camera, Math.PI / 6); // radians, transform orientation
cameras.setZoom(camera, 2);
cameras.setBounds(camera, { minX: 0, minY: 0, maxX: 500, maxY: 300 });

const screen = cameras.worldToScreen({ x: 130, y: 90 }); // frozen { x, y }
const world = cameras.screenToWorld(screen); // inverse within 1e-9
const state = cameras.getState(); // frozen snapshot; no matrix or live reference

try {
  cameras.setZoom(camera, 0);
} catch (error) {
  if (error.code === CAMERA_ERROR_CODES.INVALID_ZOOM) {
    // zoom, bounds, position and active selection are unchanged
  }
}

entities.destroyEntity(view); // remaining camera becomes active in registration order
engine.pause(); // camera values and active selection stay unchanged
engine.resume();
engine.dispose(); // disposes cameras as part of engine-managed subsystem teardown (see Engine.dispose())
```

`worldToScreen()` and `screenToWorld()` accept only point-like `{ x, y }` values; project
`transform.position` explicitly when converting a transform. Forward projection translates by
the camera center, counter-rotates by negative camera rotation, scales by zoom, then offsets to
the viewport center; inversion applies the opposite steps. Bounds clamp the axis-aligned visible
rectangle after position, zoom, viewport or bounds changes and ignore rotation. Oversized
viewports center within bounds, and `clearBounds()` preserves the resulting stored position.

Manager states are `DETACHED`, `ACTIVE`, `SUSPENDED` and `DISPOSED`; reads and projections stay
available while suspended, and disposal is terminal and idempotent. Rejections throw
`CameraError` with stable codes from `CAMERA_ERROR_CODES` and report exact `phase` and `field`
values. Frozen diagnostics live at `cameras.diagnostics` and `engine.cameras.diagnostics`, never
in `engine.info`; they expose `state`, `cameraCount`, `cameraIds`, `activeCameraId`,
`lastOperation` and `lastFailure` and remain readable after disposal.

Validate the subsystem with:

```sh
docker compose run --rm engine-tests npm test
docker compose run --rm engine-tests node --test tests/integration/camera-soak.test.js
```

## Event System

The `EventManager` module provides a centralized, engine-owned, bounded FIFO event queue. Events are published as deeply frozen snapshots with monotonic sequence numbers. Consumption is explicit via `snapshot()`, `drain()`, and `clear()`; there are no callbacks, promises, or observers.

```js
import { Engine, EventManager } from './src/index.js';

const engine = new Engine({ canvas: '#game' });
const events = new EventManager({ capacity: 256 });
engine.attachEvents(events);
await engine.initialize();

console.log(events.snapshot());
// [{ sequence, type: 'engine:init', payload: { sequence, phase: 'init' }, stage }]
console.log(engine.events.diagnostics);
console.log(events.drain()); // empties queue
```

Lifecycle events are published for `engine:init`, `engine:start`, `engine:pause`, `engine:resume`, `engine:stop`, and `engine:dispose`. `engine.info` remains unchanged; diagnostics are exposed only through `engine.events.diagnostics`. Invalid operations throw `EventError` with stable codes from `EVENT_ERROR_CODES`.

## Asset Loading

Assets are opaque requests owned by one `AssetManager`. Register a trimmed, unique logical name
and a present source reference; a fresh asset is `PENDING` with `null` result and `null` failure.
The manager never reads, copies, freezes or interprets the source, result or failure values you
supply. Requesting a load immediately records `LOADING`; `complete()` and `fail()` are delivered
explicitly and observed only by reading state snapshots.

```javascript
import {
  ASSET_ERROR_CODES,
  AssetManager,
  AssetState,
  Engine
} from './src/index.js';

const manager = new AssetManager();
const engine = new Engine({ canvas });
engine.attachAssets(manager);
await engine.initialize();

const sprite = manager.register('sprite', { locator: 'sprite-atlas' });
manager.requestLoad(sprite); // observable as LOADING before completion arrives

// Caller-supplied result; the manager stores the same reference without decoding it.
const result = { texture: { width: 32 } };
manager.complete(sprite, result);
const state = manager.getState(sprite); // frozen metadata, opaque result reference
console.log(state.state === AssetState.LOADED, state.result === result);

try {
  manager.requestLoad(sprite);
} catch (error) {
  if (error.code === ASSET_ERROR_CODES.ALREADY_LOADING) {
    // no duplicate work or record was created
  }
}

manager.release(sprite); // retires the identity and clears held result/failure
engine.dispose(); // includes assets in engine-managed subsystem teardown (see Engine.dispose() for full order)
```

Manager states are `DETACHED`, `ACTIVE`, `SUSPENDED` and `DISPOSED`; only `DISPOSED` is terminal.
Engine initialize maps to `attach()`, start/resume to `resume()`, pause/stop and hidden visibility
to `suspend()`, and engine disposal calls `dispose()` once. Asset reads and operations remain
available while suspended. A released target rejects `ASSET_RELEASED`; a target destroyed by
manager disposal rejects `ASSET_DESTROYED`; already-returned snapshots remain unchanged.

Rejections throw `AssetError` with stable codes from `ASSET_ERROR_CODES` and exact `phase` and
`field` values. Diagnostics live at `manager.diagnostics` and `engine.assets.diagnostics`, never in
`engine.info`; the frozen snapshot exposes `state`, `assetCount`, `assetIds`, `lastOperation` and
`lastFailure` and remains readable after disposal.

### Asset Loader Adapters (016, additive)

`AssetLoaderManager` adds additive image/audio-descriptor/JSON loader adapters over the 007
asset handle/state machine. Core loaders use only injected platform capabilities (no DOM/network
APIs in core); browser capability adapters live in examples (e.g. `examples/mvp-game/capabilities.js`).
It supports manager-scoped cache/in-flight dedupe, dependency registration with atomic
cycle/missing rejection, and frozen progress/diagnostics snapshots. `engine.info` remains unchanged.

Validate the subsystem with:

```sh
docker compose run --rm engine-tests npm test
docker compose run --rm engine-tests node --test tests/unit/assets.test.js
docker compose run --rm engine-tests node --test tests/integration/asset-engine.test.js
docker compose run --rm engine-tests node --test tests/integration/asset-soak.test.js
```

## Physics and Collision

Physics is an optional, dependency-free 2D subsystem owned by one `PhysicsManager`. Register opaque
colliders with a trimmed unique name, opaque owner reference, and an axis-aligned rectangle or
circle shape. Colliders carry response metadata: `bodyType` (`STATIC`, `KINEMATIC`, `DYNAMIC`),
`mass` (> 0), and `restitution` (0..1). Defaults are `KINEMATIC`, `1`, `0`, preserving 008 motion
for existing registrations. Motion and response advance only through explicit `step(delta)` calls.

```javascript
import {
  BodyType,
  Engine,
  PHYSICS_ERROR_CODES,
  PhysicsManager
} from './src/index.js';

const physics = new PhysicsManager();
const engine = new Engine({ canvas });
engine.attachPhysics(physics);
await engine.initialize();

const ball = physics.register('ball', ownerA, { type: 'circle', radius: 10 }, {
  x: 0, y: 0, velocityX: 120, bodyType: BodyType.DYNAMIC, mass: 1, restitution: 0.5
});
const wall = physics.register('wall', ownerB, { type: 'rectangle', width: 20, height: 100 }, {
  x: 40, y: 0, bodyType: BodyType.STATIC
});

physics.step(0.016); // deterministic impulse/positional response
physics.setBody(ball, { restitution: 0 }); // atomic body update
console.log(physics.getState(ball).bodyType, physics.collisions().currentPairs);

try {
  physics.setBody(ball, { mass: 0 });
} catch (error) {
  if (error.code === PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE) {
    // atomic rejection; collider unchanged
  }
}

physics.release(ball);
engine.dispose(); // includes physics in engine-managed subsystem teardown (see Engine.dispose() for full order)
```

Response rules: only `DYNAMIC` bodies receive impulse/positional correction; `STATIC`/`KINEMATIC`
never change from response; pair restitution uses `min(a,b)`; disabled/released colliders do not
participate; non-finite response outputs are never committed. Collision observations keep 008 field
order and are observational. Diagnostics remain frozen/bounded at `physics.diagnostics` and
`engine.physics.diagnostics`, never in `engine.info`.

### Physics Extensions (015, additive)

015 extends the 008/009 physics subsystem additively (no polygon/partitioning/CCD):

- `setGravity({x,y})` / `getGravity()` configure global gravity; effective acceleration is `acceleration + gravity * gravityScale`.
- `step(delta)` integrates non-static enabled bodies with acceleration, gravity scale, and friction damping `max(0, 1 - friction * delta)`; defaults preserve 008/009 behavior.
- `queryPoint(x, y)` returns a frozen `{ point, matches }` with inclusive boundary checks.
- `layer`/`mask` filtering is symmetric; `trigger` bodies report overlaps/events but produce no physical response.
- When an attached 012 `EventManager` is present, physics publishes frozen `physics:collision` / `physics:trigger` events on entered overlaps; publish failures are contained in diagnostics.
- Unsupported polygon/partitioning/CCD fields reject atomically with `UNSUPPORTED_FEATURE`.

Validate the subsystem with:

```sh
docker compose run --rm engine-tests npm test
docker compose run --rm engine-tests node --test tests/unit/physics-response.test.js
docker compose run --rm engine-tests node --test tests/integration/physics-engine.test.js
docker compose run --rm engine-tests node --test tests/integration/physics-soak.test.js
```

## Rendering

Rendering is optional and additive. Attach one `RenderManager` before `initialize()`, then register
frozen, manager-owned renderables. Each frame draws eligible renderables with a deterministic
`layer`/`zIndex`/registration order between scene `onRender` and the engine render hook. Renderables
use `WORLD` camera projection or fixed `SCREEN` coordinates; valid but unavailable `IMAGE`/`SPRITE`
sources are skipped at draw time. Renderables support additive `opacity`, `scaleX`, `scaleY`, and
`rotation`, and `SPRITE` adds frame sub-rectangle fields. `engine.info` remains unchanged.

```javascript
import {
  Engine,
  RenderManager,
  RenderableType,
  RenderSpace
} from './src/index.js';

const render = new RenderManager();
const engine = new Engine({ canvas });
engine.attachRender(render);
await engine.initialize();

const box = render.register({
  name: 'box',
  owner: { kind: 'demo' },
  type: RenderableType.RECTANGLE,
  space: RenderSpace.WORLD,
  x: 10,
  y: 20,
  width: 60,
  height: 40,
  fill: '#60a5fa',
  stroke: '#bfdbfe',
  lineWidth: 2,
  layer: 0,
  zIndex: 1,
  opacity: 0.9,
  rotation: Math.PI / 12
});
render.register({
  owner: { kind: 'demo' },
  type: RenderableType.SPRITE,
  x: 100,
  y: 20,
  width: 32,
  height: 32,
  source: 'spritesheet',
  frameX: 0,
  frameY: 0,
  frameWidth: 16,
  frameHeight: 16
});
render.update(box, { x: 40, scaleX: 1.5 }); // new frozen snapshot; invalid patches reject atomically
console.log(render.getState(box), render.diagnostics);
engine.resize(640, 360); // finite positive dimensions only
engine.start();
```

Returned snapshots are manager-owned opaque handles and can be passed back to `getState`, `update`,
and `release`; positive integer ids and live names remain valid targets.

Render diagnostics stay at `render.diagnostics` and `engine.render.diagnostics`, never in
`engine.info`. The frozen snapshot exposes `state`, `renderableCount`, `renderableIds`,
`drawnLastFrame`, `skippedLastFrame`, `lastOperation` and `lastFailure`. Reading diagnostics never
changes state, operation history, or frame counters, and remains valid after disposal. Failures use
`RenderError` with stable codes from `RENDER_ERROR_CODES`. The public surface is defined in
[`contracts/rendering-api.md`](specs/010-rendering/contracts/rendering-api.md).

Validate the subsystem with:

```sh
docker compose run --rm engine-tests npm test
docker compose run --rm engine-tests node --test tests/unit/render.test.js tests/unit/render-validation.test.js tests/unit/render-math.test.js tests/unit/render-errors.test.js tests/unit/diagnostics-render.test.js
docker compose run --rm engine-tests node --test tests/integration/render-engine.test.js tests/integration/render-camera.test.js tests/integration/render-soak.test.js
```

## Documentation

### Engine core lifecycle

- [Feature specification](specs/001-engine-core-lifecycle/spec.md)
- [Implementation plan](specs/001-engine-core-lifecycle/plan.md)
- [Quickstart and validation guide](specs/001-engine-core-lifecycle/quickstart.md)
- [Task list](specs/001-engine-core-lifecycle/tasks.md)

### Input System

- [Feature specification](specs/002-input-system/spec.md)
- [Implementation plan](specs/002-input-system/plan.md)
- [Quickstart and validation guide](specs/002-input-system/quickstart.md)
- [Task list](specs/002-input-system/tasks.md)

### Scene Management

- [Feature specification](specs/003-scene-management/spec.md)
- [Implementation plan](specs/003-scene-management/plan.md)
- [Quickstart and validation guide](specs/003-scene-management/quickstart.md)
- [Task list](specs/003-scene-management/tasks.md)

### Entity/Component System

- [Feature specification](specs/004-entity-component-system/spec.md)
- [Implementation plan](specs/004-entity-component-system/plan.md)
- [Quickstart and validation guide](specs/004-entity-component-system/quickstart.md)
- [Task list](specs/004-entity-component-system/tasks.md)

### Transform Management

- [Feature specification](specs/005-transform-management/spec.md)
- [Implementation plan](specs/005-transform-management/plan.md)
- [Quickstart and validation guide](specs/005-transform-management/quickstart.md)
- [Task list](specs/005-transform-management/tasks.md)

### Camera and Viewport

- [Feature specification](specs/006-camera-viewport/spec.md)
- [Implementation plan](specs/006-camera-viewport/plan.md)
- [Quickstart and validation guide](specs/006-camera-viewport/quickstart.md)
- [Task list](specs/006-camera-viewport/tasks.md)

### Asset Loading

- [Feature specification](specs/007-asset-loading/spec.md)
- [Implementation plan](specs/007-asset-loading/plan.md)
- [Quickstart and validation guide](specs/007-asset-loading/quickstart.md)
- [Task list](specs/007-asset-loading/tasks.md)

### Physics and Collision

- [Feature specification](specs/008-physics-collision/spec.md)
- [Implementation plan](specs/008-physics-collision/plan.md)
- [Quickstart and validation guide](specs/008-physics-collision/quickstart.md)
- [Task list](specs/008-physics-collision/tasks.md)

### Physics Response

- [Feature specification](specs/009-physics-response/spec.md)
- [Implementation plan](specs/009-physics-response/plan.md)
- [Quickstart and validation guide](specs/009-physics-response/quickstart.md)
- [Task list](specs/009-physics-response/tasks.md)

### Rendering

- [Feature specification](specs/010-rendering/spec.md)
- [Implementation plan](specs/010-rendering/plan.md)
- [Quickstart and validation guide](specs/010-rendering/quickstart.md)
- [Task list](specs/010-rendering/tasks.md)

### Foundation Quality and Roadmap Alignment

- [Feature specification](specs/011-foundation-quality/spec.md)
- [Implementation plan](specs/011-foundation-quality/plan.md)
- [Quickstart and validation guide](specs/011-foundation-quality/quickstart.md)
- [Task list](specs/011-foundation-quality/tasks.md)

### Event System

- [Feature specification](specs/012-event-system/spec.md)
- [Implementation plan](specs/012-event-system/plan.md)
- [Quickstart and validation guide](specs/012-event-system/quickstart.md)
- [Task list](specs/012-event-system/tasks.md)

### Rendering Extensions

- [Feature specification](specs/013-rendering-extensions/spec.md)
- [Implementation plan](specs/013-rendering-extensions/plan.md)
- [Quickstart and validation guide](specs/013-rendering-extensions/quickstart.md)
- [Task list](specs/013-rendering-extensions/tasks.md)

### Entity Activation

- [Feature specification](specs/014-entity-activation/spec.md)
- [Implementation plan](specs/014-entity-activation/plan.md)
- [Quickstart and validation guide](specs/014-entity-activation/quickstart.md)
- [Task list](specs/014-entity-activation/tasks.md)

### Physics Extensions

- [Feature specification](specs/015-physics-extensions/spec.md)
- [Implementation plan](specs/015-physics-extensions/plan.md)
- [Quickstart and validation guide](specs/015-physics-extensions/quickstart.md)
- [Task list](specs/015-physics-extensions/tasks.md)

### Asset Loaders

- [Feature specification](specs/016-asset-loaders/spec.md)
- [Implementation plan](specs/016-asset-loaders/plan.md)
- [Quickstart and validation guide](specs/016-asset-loaders/quickstart.md)
- [Task list](specs/016-asset-loaders/tasks.md)

### MVP Game

- [Feature specification](specs/017-mvp-game/spec.md)
- [Implementation plan](specs/017-mvp-game/plan.md)
- [Quickstart and validation guide](specs/017-mvp-game/quickstart.md)
- [Task list](specs/017-mvp-game/tasks.md)

## Roadmap Alignment

The high-level roadmap is maintained in [`roadmap.md`](roadmap.md). It includes evidence-based milestone status, a Phase 0-12 traceability matrix, and planned feature identifiers for remaining gaps (`018`-`023`).

## Architecture Decision Records

- [ADR-0001 Engine Core and Lifecycle](docs/adr/0001-engine-core-lifecycle.md)
- [ADR-0002 Input System](docs/adr/0002-input-system.md)
- [ADR-0003 Scene Management](docs/adr/0003-scene-management.md)
- [ADR-0004 Entity and Component System](docs/adr/0004-entity-component-system.md)
- [ADR-0005 Transform Management](docs/adr/0005-transform-management.md)
- [ADR-0006 Camera and Viewport](docs/adr/0006-camera-viewport.md)
- [ADR-0007 Asset Loading](docs/adr/0007-asset-loading.md)
- [ADR-0008 Physics and Collision](docs/adr/0008-physics-collision.md)
- [ADR-0009 Physics Response](docs/adr/0009-physics-response.md)
- [ADR-0010 Rendering Architecture](docs/adr/0010-rendering-architecture.md)
- [ADR-0011 Foundation Quality](docs/adr/0011-foundation-quality.md)
- [ADR-0012 Event System](docs/adr/0012-event-system.md)
- [ADR-0013 Rendering Extensions](docs/adr/0013-rendering-extensions.md)
- [ADR-0014 Entity Activation](docs/adr/0014-entity-activation.md)
- [ADR-0015 Physics Extensions](docs/adr/0015-physics-extensions.md)
- [ADR-0016 Asset Loaders](docs/adr/0016-asset-loaders.md)
- [ADR-0017 MVP Game](docs/adr/0017-mvp-game.md)

## Quality Gates

Run the full quality gate in Docker:

```sh
docker compose run --rm engine-tests npm run validate
```

Individual commands:

```sh
docker compose run --rm engine-tests npm run lint
docker compose run --rm engine-tests npm test
docker compose run --rm engine-tests npm run build
```
