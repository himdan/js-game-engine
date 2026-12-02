import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CameraManager,
  CameraManagerState,
  Engine,
  EngineError,
  EntityManager,
  EntityManagerState,
  InputController,
  SceneManager,
  TransformManager
} from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeEventSource } from '../fakes/FakeEventSource.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeInputSurface } from '../fakes/FakeInputSurface.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';
import { FakeScene } from '../fakes/FakeScene.js';

function harness(dependencies = {}) {
  const surface = new FakeRenderingSurface();
  const scheduler = new FakeFrameScheduler();
  const renderer = new FakeRenderer();
  const documentObject = new FakeDocument({
    elements: new Map([['#game', surface]])
  });
  const engine = new Engine(
    { canvas: '#game' },
    {
      document: documentObject,
      clock: new FakeClock(0),
      scheduler,
      renderer,
      logger: { debug() {} },
      ...dependencies
    }
  );
  return { engine, scheduler, renderer, document: documentObject };
}

test('attachCameras maps lifecycle, wires observers and preserves camera data', async () => {
  const { engine, document: documentObject } = harness();
  const entities = new EntityManager();
  const cameras = new CameraManager();
  const entity = entities.createEntity();
  const camera = cameras.register(entity);
  cameras.setPosition(camera, 12, -8);
  cameras.setRotation(camera, 0.3);
  cameras.setZoom(camera, 1.5);
  cameras.setViewport(camera, 640, 480);
  cameras.setBounds(camera, { minX: -100, minY: -100, maxX: 100, maxY: 100 });
  const snapshot = cameras.getState(camera);
  const infoKeys = Object.keys(engine.info);

  let cameraHandoff = false;
  const setScenes = engine._loop.setScenes.bind(engine._loop);
  engine._loop.setScenes = (manager) => {
    if (manager === cameras) {
      cameraHandoff = true;
    }
    return setScenes(manager);
  };

  assert.equal(engine.cameras, null);
  assert.equal(engine.attachEntities(entities), engine);
  assert.equal(engine.attachCameras(cameras), engine);
  assert.equal(engine.cameras, cameras);
  assert.equal(cameraHandoff, false);
  assert.throws(
    () => engine.attachCameras(new CameraManager()),
    (error) => error instanceof EngineError && error.code === 'INVALID_TRANSITION'
  );

  await engine.initialize();
  assert.equal(entities.state, EntityManagerState.ACTIVE);
  assert.equal(cameras.state, CameraManagerState.ACTIVE);
  assert.equal(entities._cameraObserver, cameras);
  assert.equal(cameras._entityObserver, entities);

  engine.start();
  for (let cycle = 0; cycle < 100; cycle += 1) {
    engine.pause();
    assert.equal(cameras.state, CameraManagerState.SUSPENDED);
    engine.resume();
    assert.equal(cameras.state, CameraManagerState.ACTIVE);
  }

  documentObject.setVisibility(true);
  assert.equal(cameras.state, CameraManagerState.SUSPENDED);
  documentObject.setVisibility(false);
  assert.equal(cameras.state, CameraManagerState.ACTIVE);

  engine.stop();
  assert.equal(cameras.state, CameraManagerState.SUSPENDED);
  assert.deepEqual(cameras.getState(camera), snapshot);
  assert.equal(cameras.getActive(), camera);
  assert.deepEqual(Object.keys(engine.info), infoKeys);

  engine.dispose();
  assert.equal(cameras.state, CameraManagerState.DISPOSED);
  assert.equal(cameras.diagnostics.state, CameraManagerState.DISPOSED);
  assert.deepEqual(cameras.cameraIds, []);
  assert.equal(cameras._entityObserver, null);
});

test('camera observer wiring works when cameras are attached first', async () => {
  const { engine } = harness();
  const entities = new EntityManager();
  const cameras = new CameraManager();
  entities.createEntity();
  cameras.register('e1');

  assert.equal(engine.attachCameras(cameras), engine);
  assert.equal(engine.attachEntities(entities), engine);
  await engine.initialize();

  assert.equal(entities._cameraObserver, cameras);
  assert.equal(cameras._entityObserver, entities);
  assert.equal(cameras.state, CameraManagerState.ACTIVE);
  engine.dispose();
});

test('engine disposal follows scenes, entities, transforms, cameras, renderer, input', async () => {
  const { engine, renderer } = harness();
  const scenes = new SceneManager();
  scenes.register(new FakeScene('root'));
  const entities = new EntityManager();
  const transforms = new TransformManager();
  const cameras = new CameraManager();
  const entity = entities.createEntity();
  transforms.register(entity);
  cameras.register(entity);
  const input = new InputController({
    source: new FakeEventSource(),
    surface: new FakeInputSurface()
  });

  const order = [];
  const wrap = (target, name) => {
    const original = target.dispose.bind(target);
    target.dispose = (...args) => {
      order.push(name);
      return original(...args);
    };
  };
  wrap(scenes, 'scenes');
  wrap(entities, 'entities');
  wrap(transforms, 'transforms');
  wrap(cameras, 'cameras');
  wrap(renderer, 'renderer');
  wrap(input, 'input');

  engine.attachScenes(scenes);
  engine.attachEntities(entities);
  engine.attachTransforms(transforms);
  engine.attachCameras(cameras);
  engine.attachInput(input);
  await engine.initialize();
  engine.start();
  engine.dispose();

  assert.deepEqual(order, ['scenes', 'entities', 'transforms', 'cameras', 'renderer', 'input']);
  assert.equal(cameras.diagnostics.lastOperation.operation, 'dispose');
});
