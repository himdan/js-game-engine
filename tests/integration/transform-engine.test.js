import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  Engine,
  EngineError,
  EntityManager,
  EntityManagerState,
  InputController,
  SceneManager,
  TransformManager,
  TransformManagerState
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

test('attachTransforms maps lifecycle, wires observers and preserves spatial data', async () => {
  const { engine, scheduler, document: documentObject } = harness();
  const entities = new EntityManager();
  const transforms = new TransformManager();
  const entity = entities.createEntity();
  const child = transforms.register('child');
  transforms.register(entity);
  transforms.setParent(child, entity);
  transforms.setPosition(child, 3, 4);
  const local = transforms.getLocal(child);
  const world = transforms.getWorld(child);
  const infoKeys = Object.keys(engine.info);

  assert.equal(engine.transforms, null);
  assert.equal(engine.attachEntities(entities), engine);
  assert.equal(engine.attachTransforms(transforms), engine);
  assert.equal(engine.transforms, transforms);
  assert.throws(
    () => engine.attachTransforms(new TransformManager()),
    (error) => error instanceof EngineError && error.code === 'INVALID_TRANSITION'
  );

  await engine.initialize();
  assert.equal(entities.state, EntityManagerState.ACTIVE);
  assert.equal(transforms.state, TransformManagerState.ACTIVE);
  assert.equal(entities._transformObserver, transforms);
  assert.equal(transforms._entityObserver, entities);

  engine.setUpdateHook(() => {});
  engine.setRenderHook(() => {});
  engine.start();
  scheduler.flush(0);

  for (let cycle = 0; cycle < 100; cycle += 1) {
    engine.pause();
    assert.equal(transforms.state, TransformManagerState.SUSPENDED);
    engine.resume();
    assert.equal(transforms.state, TransformManagerState.ACTIVE);
  }

  documentObject.setVisibility(true);
  assert.equal(transforms.state, TransformManagerState.SUSPENDED);
  documentObject.setVisibility(false);
  assert.equal(transforms.state, TransformManagerState.ACTIVE);

  engine.stop();
  assert.equal(transforms.state, TransformManagerState.SUSPENDED);
  assert.deepEqual(transforms.getLocal(child), local);
  assert.deepEqual(transforms.getWorld(child), world);
  assert.equal(transforms.getParent(child).id, entity.id);
  assert.deepEqual(Object.keys(engine.info), infoKeys);

  engine.dispose();
  assert.equal(engine.transforms, transforms);
  assert.equal(transforms.state, TransformManagerState.DISPOSED);
  assert.equal(transforms.diagnostics.state, TransformManagerState.DISPOSED);
  assert.deepEqual(transforms.transformIds, []);
  assert.equal(transforms._entityObserver, null);
});

test('observer wiring works when transforms are attached first', async () => {
  const { engine } = harness();
  const entities = new EntityManager();
  const transforms = new TransformManager();
  entities.createEntity();
  transforms.register('e1');

  assert.equal(engine.attachTransforms(transforms), engine);
  assert.equal(engine.attachEntities(entities), engine);
  await engine.initialize();

  assert.equal(entities._transformObserver, transforms);
  assert.equal(transforms._entityObserver, entities);
  assert.equal(transforms.state, TransformManagerState.ACTIVE);
  engine.dispose();
});

test('engine disposal follows scenes, entities, transforms, renderer, input', async () => {
  const { engine, renderer } = harness();
  const scenes = new SceneManager();
  scenes.register(new FakeScene('root'));
  const entities = new EntityManager();
  const transforms = new TransformManager();
  const entity = entities.createEntity();
  transforms.register(entity);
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
  wrap(renderer, 'renderer');
  wrap(input, 'input');

  engine.attachScenes(scenes);
  engine.attachEntities(entities);
  engine.attachTransforms(transforms);
  engine.attachInput(input);
  await engine.initialize();
  engine.start();
  engine.dispose();

  assert.deepEqual(order, ['scenes', 'entities', 'transforms', 'renderer', 'input']);
  assert.equal(transforms.diagnostics.lastOperation.operation, 'dispose');
});
