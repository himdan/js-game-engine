import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  Engine,
  EntityManager,
  TransformManager,
  TransformManagerState,
  TRANSFORM_ERROR_CODES
} from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';

function harness() {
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
      logger: { debug() {} }
    }
  );
  return { engine, scheduler };
}

test('engine exposes the same frozen diagnostics snapshot and unchanged info shape', async () => {
  const { engine } = harness();
  const entities = new EntityManager();
  const transforms = new TransformManager();
  const infoKeys = Object.keys(engine.info);

  engine.attachEntities(entities);
  engine.attachTransforms(transforms);
  await engine.initialize();

  for (let index = 0; index < 3; index += 1) {
    transforms.register(entities.createEntity());
  }
  transforms.setParent('e3', 'e1');
  transforms.setParent('e2', 'e1');
  transforms.setPosition('e2', 9, 1);
  assert.throws(() => transforms.setParent('e1', 'e3'));

  assert.equal(engine.transforms.diagnostics, transforms.diagnostics);
  const snapshot = transforms.diagnostics;
  assert.equal(snapshot.transformCount, 3);
  assert.deepEqual(snapshot.transformIds, ['e1', 'e2', 'e3']);
  assert.deepEqual(snapshot.rootIds, ['e1']);
  assert.deepEqual(
    snapshot.relationships.map((entry) => [entry.entityId, entry.parentId, [...entry.children]]),
    [
      ['e1', null, ['e2', 'e3']],
      ['e2', 'e1', []],
      ['e3', 'e1', []]
    ]
  );
  assert.equal(snapshot.lastOperation.code, TRANSFORM_ERROR_CODES.CYCLE_DETECTED);
  assert.equal(snapshot.lastFailure.field, 'parentId');
  assert.ok(Object.isFrozen(snapshot));
  assert.deepEqual(Object.keys(engine.info), infoKeys);

  engine.dispose();
  const afterDisposal = engine.transforms.diagnostics;
  assert.equal(afterDisposal.state, TransformManagerState.DISPOSED);
  assert.equal(afterDisposal.transformCount, 0);
  assert.deepEqual(afterDisposal.transformIds, []);
  assert.deepEqual(afterDisposal.rootIds, []);
  assert.deepEqual(afterDisposal.relationships, []);
  assert.equal(afterDisposal.lastOperation.operation, 'dispose');
  assert.equal(afterDisposal.lastFailure.code, TRANSFORM_ERROR_CODES.CYCLE_DETECTED);
  assert.deepEqual(Object.keys(engine.info), infoKeys);
});
