import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  Engine,
  EntityManager,
  EntityManagerState
} from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeComponent } from '../fakes/FakeComponent.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';

test('engine and manager expose the same frozen diagnostics without changing engine.info', async () => {
  const surface = new FakeRenderingSurface();
  const scheduler = new FakeFrameScheduler();
  const documentObject = new FakeDocument({
    elements: new Map([['#game', surface]])
  });
  const engine = new Engine(
    { canvas: '#game' },
    {
      document: documentObject,
      clock: new FakeClock(0),
      scheduler,
      renderer: new FakeRenderer(),
      logger: { debug() {} }
    }
  );
  const manager = new EntityManager();
  const infoKeys = Object.keys(engine.info);
  engine.attachEntities(manager);
  await engine.initialize();

  const entity = manager.createEntity();
  const failing = new FakeComponent('bad').failRelease(new Error('release failed'));
  manager.attachComponent(entity, 'bad', failing);
  assert.throws(() => manager.getComponent(entity, 'missing'), (error) => error.code === 'UNKNOWN_COMPONENT');
  manager.removeComponent(entity, 'bad');

  const snapshot = engine.entities.diagnostics;
  assert.equal(snapshot, manager.diagnostics);
  assert.equal(snapshot.state, EntityManagerState.ACTIVE);
  assert.equal(snapshot.entityCount, 1);
  assert.equal(snapshot.componentCount, 0);
  assert.equal(snapshot.lastOperation.outcome, 'success');
  assert.equal(snapshot.lastOperation.operation, 'remove');
  assert.equal(snapshot.lastReleaseFailure.code, 'RELEASE_FAILED');
  assert.deepEqual(Object.keys(engine.info), infoKeys);

  engine.dispose();
  assert.equal(engine.entities.diagnostics.state, EntityManagerState.DISPOSED);
  assert.equal(engine.entities.diagnostics.entityCount, 0);
  assert.equal(engine.entities.diagnostics.lastReleaseFailure.message, 'release failed');
});
