import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  Engine,
  EngineError,
  EntityManager,
  EntityManagerState
} from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeComponent } from '../fakes/FakeComponent.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';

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

test('attachEntities maps lifecycle without changing entity composition', async () => {
  const { engine, scheduler } = harness();
  const manager = new EntityManager();
  const entity = manager.createEntity();
  const component = new FakeComponent('position');
  manager.attachComponent(entity, 'position', component);
  const infoKeys = Object.keys(engine.info);

  assert.equal(engine.entities, null);
  assert.equal(engine.attachEntities(manager), engine);
  assert.equal(engine.entities, manager);
  assert.throws(
    () => engine.attachEntities(new EntityManager()),
    (error) => error instanceof EngineError && error.code === 'INVALID_TRANSITION'
  );

  await engine.initialize();
  assert.equal(manager.state, EntityManagerState.ACTIVE);
  engine.setUpdateHook(() => {});
  engine.setRenderHook(() => {});
  engine.start();
  scheduler.flush(0);
  scheduler.flush(16);

  for (let cycle = 0; cycle < 100; cycle += 1) {
    engine.pause();
    assert.equal(manager.state, EntityManagerState.SUSPENDED);
    engine.resume();
    assert.equal(manager.state, EntityManagerState.ACTIVE);
  }
  engine.stop();
  assert.equal(manager.state, EntityManagerState.SUSPENDED);

  assert.deepEqual(manager.entityIds, ['e1']);
  assert.deepEqual(entity.componentNames, ['position']);
  assert.equal(manager.getComponent(entity, 'position'), component);
  assert.equal(component.calls.length, 0);
  assert.deepEqual(Object.keys(engine.info), infoKeys);

  engine.dispose();
  assert.equal(manager.state, EntityManagerState.DISPOSED);
  assert.equal(component.calls.length, 1);
  assert.equal(component.calls[0].reason, 'dispose');
  assert.equal(engine.entities.diagnostics.state, EntityManagerState.DISPOSED);
});

test('a failed engine initialization leaves the entity manager detached and retry succeeds', async () => {
  let attempts = 0;
  const { engine, renderer } = harness();
  const originalInitialize = renderer.initialize.bind(renderer);
  renderer.initialize = async (...args) => {
    attempts += 1;
    if (attempts === 1) {
      throw new Error('renderer unavailable');
    }
    return originalInitialize(...args);
  };
  const manager = new EntityManager();
  const entity = manager.createEntity();
  engine.attachEntities(manager);

  await assert.rejects(() => engine.initialize());
  assert.equal(manager.state, EntityManagerState.DETACHED);
  assert.deepEqual(manager.entityIds, ['e1']);

  await engine.initialize();
  assert.equal(manager.state, EntityManagerState.ACTIVE);
  assert.equal(manager.getEntity(entity), entity);
  engine.dispose();
});
