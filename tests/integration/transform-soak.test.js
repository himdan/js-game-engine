import assert from 'node:assert/strict';
import { test } from 'node:test';
import { performance } from 'node:perf_hooks';
import {
  Engine,
  TransformManager,
  TransformManagerState
} from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';

const ENTITIES = 1000;
const UPDATES = 1000;
const READS = 10000;
const CYCLES = 100;
const BUDGET_MS = 0.167; // 1 percent of the 16.67 ms frame budget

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
  return { engine, document: documentObject };
}

test('1,000 transforms, 1,000 updates, 10,000 world reads and 100 engine cycles stay bounded', async () => {
  const manager = new TransformManager();
  for (let index = 0; index < ENTITIES; index += 1) {
    manager.register(`e${index + 1}`);
  }
  for (let index = 1; index < ENTITIES; index += 1) {
    manager.setParent(`e${index + 1}`, `e${Math.floor((index - 1) / 2) + 1}`);
  }
  for (let index = 0; index < UPDATES; index += 1) {
    manager.setPosition(`e${(index % ENTITIES) + 1}`, index, -index);
  }

  assert.equal(manager.transformIds.length, ENTITIES);
  assert.deepEqual(manager.diagnostics.rootIds, ['e1']);

  const held = manager.getWorld('e1000');
  const start = performance.now();
  for (let read = 0; read < READS; read += 1) {
    manager.getWorld(`e${(read % ENTITIES) + 1}`);
  }
  const mean = (performance.now() - start) / READS;

  assert.ok(mean < BUDGET_MS, `mean world-read handoff ${mean}ms exceeded ${BUDGET_MS}ms`);
  assert.ok(Object.isFrozen(held));
  assert.ok(Object.isFrozen(held.position));
  assert.deepEqual(Object.keys(held), ['position', 'rotation', 'scale']);
  assert.deepEqual(manager.getWorld('e1000'), held);

  const diagnostics = manager.diagnostics;
  assert.deepEqual(Object.keys(diagnostics), [
    'state',
    'transformCount',
    'transformIds',
    'rootIds',
    'relationships',
    'lastOperation',
    'lastFailure'
  ]);
  assert.equal(diagnostics.transformCount, ENTITIES);
  assert.equal(diagnostics.relationships.length, ENTITIES);
  assert.deepEqual(
    Object.keys(diagnostics.lastOperation),
    ['sequence', 'operation', 'entityId', 'parentId', 'outcome', 'code', 'phase', 'field']
  );
  assert.equal(diagnostics.lastOperation.operation, 'getWorld');
  assert.equal(diagnostics.lastOperation.outcome, 'success');

  // Engine.stop() is terminal, so each cycle uses a fresh engine; the next cycle's
  // start follows the previous stop, preserving the pause → resume → stop → start tuple.
  for (let cycle = 0; cycle < CYCLES; cycle += 1) {
    const { engine, document } = harness();
    const cyclic = new TransformManager();
    cyclic.register('c1');
    cyclic.register('c2');
    cyclic.setParent('c2', 'c1');
    cyclic.setPosition('c2', cycle, -cycle);
    cyclic.attach();

    engine.attachTransforms(cyclic);
    await engine.initialize();
    engine.start();
    engine.pause();
    assert.equal(cyclic.state, TransformManagerState.SUSPENDED);
    engine.resume();
    assert.equal(cyclic.state, TransformManagerState.ACTIVE);

    document.setVisibility(true);
    assert.equal(cyclic.state, TransformManagerState.SUSPENDED);
    document.setVisibility(false);
    assert.equal(cyclic.state, TransformManagerState.ACTIVE);

    engine.stop();
    assert.equal(cyclic.state, TransformManagerState.SUSPENDED);
    assert.deepEqual(cyclic.getLocal('c2'), {
      position: { x: cycle, y: -cycle },
      rotation: 0,
      scale: 1
    });
    assert.equal(cyclic.getParent('c2').id, 'c1');
    engine.dispose();
  }

  assert.equal(manager.diagnostics, diagnostics);
  assert.deepEqual(manager.getWorld('e1000'), held);
});
