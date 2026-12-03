import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  Engine,
  EngineError,
  PhysicsManager,
  PhysicsManagerState,
  SceneManager,
  EntityManager,
  TransformManager,
  CameraManager,
  AssetManager,
  InputController
} from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeEventSource } from '../fakes/FakeEventSource.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeInputSurface } from '../fakes/FakeInputSurface.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';
import { FakeScene } from '../fakes/FakeScene.js';
import { makeOwner, rectangle } from '../fakes/physics-fixtures.js';

function harness() {
  const surface = new FakeRenderingSurface();
  const scheduler = new FakeFrameScheduler();
  const renderer = new FakeRenderer();
  const documentObject = new FakeDocument({ elements: new Map([['#game', surface]]) });
  const engine = new Engine({ canvas: '#game' }, {
    document: documentObject, clock: new FakeClock(0), scheduler, renderer, logger: { debug() {} }
  });
  return { engine, renderer, document: documentObject };
}

test('attachPhysics maps lifecycle, preserves data and disposes once in order', async () => {
  const { engine, renderer, document: documentObject } = harness();
  const scenes = new SceneManager();
  const entities = new EntityManager();
  const transforms = new TransformManager();
  const cameras = new CameraManager();
  const assets = new AssetManager();
  const physics = new PhysicsManager();
  const input = new InputController({ source: new FakeEventSource(), surface: new FakeInputSurface() });
  scenes.register(new FakeScene('root'));
  const h = physics.register('a', makeOwner(), rectangle(), { x: 1, y: 2, velocityX: 1 });
  const before = physics.getState(h);
  const infoKeys = Object.keys(engine.info);

  engine.attachScenes(scenes);
  engine.attachEntities(entities);
  engine.attachTransforms(transforms);
  engine.attachCameras(cameras);
  engine.attachAssets(assets);
  engine.attachPhysics(physics);
  engine.attachInput(input);
  assert.throws(() => engine.attachPhysics(new PhysicsManager()), (e) => e instanceof EngineError);

  const order = [];
  const wrap = (obj, name) => { const orig = obj.dispose.bind(obj); obj.dispose = (...a) => { order.push(name); return orig(...a); }; };
  wrap(scenes, 'scenes'); wrap(entities, 'entities'); wrap(transforms, 'transforms'); wrap(cameras, 'cameras'); wrap(assets, 'assets'); wrap(physics, 'physics'); wrap(renderer, 'renderer'); wrap(input, 'input');

  await engine.initialize();
  assert.equal(physics.state, PhysicsManagerState.ACTIVE);
  engine.start();
  for (let i = 0; i < 100; i += 1) {
    engine.pause();
    assert.equal(physics.state, PhysicsManagerState.SUSPENDED);
    engine.resume();
    assert.equal(physics.state, PhysicsManagerState.ACTIVE);
  }
  documentObject.setVisibility(true);
  assert.equal(physics.state, PhysicsManagerState.SUSPENDED);
  documentObject.setVisibility(false);
  assert.equal(physics.state, PhysicsManagerState.ACTIVE);
  engine.stop();
  assert.equal(physics.state, PhysicsManagerState.SUSPENDED);

  assert.deepEqual(physics.getState(h), before);
  assert.deepEqual(Object.keys(engine.info), infoKeys);

  engine.dispose();
  assert.deepEqual(order, ['scenes', 'entities', 'transforms', 'cameras', 'assets', 'physics', 'renderer', 'input']);
  assert.equal(physics.state, PhysicsManagerState.DISPOSED);
  const seq = physics.diagnostics.lastOperation.sequence;
  physics.dispose();
  assert.equal(physics.diagnostics.lastOperation.sequence, seq);
});
