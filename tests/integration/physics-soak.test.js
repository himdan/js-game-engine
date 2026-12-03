import assert from 'node:assert/strict';
import { test } from 'node:test';
import { performance } from 'node:perf_hooks';
import { Engine, PhysicsManager, PhysicsManagerState } from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';
import { makeOwner, rectangle } from '../fakes/physics-fixtures.js';

const COLLIDERS = 1000;
const STEPS = 1000;
const READS = 10000;
const CYCLES = 100;
const BUDGET_MS = 0.167;

function harness() {
  const surface = new FakeRenderingSurface();
  const scheduler = new FakeFrameScheduler();
  const renderer = new FakeRenderer();
  const documentObject = new FakeDocument({ elements: new Map([['#game', surface]]) });
  const engine = new Engine({ canvas: '#game' }, {
    document: documentObject, clock: new FakeClock(0), scheduler, renderer, logger: { debug() {} }
  });
  return { engine, document: documentObject };
}

test('physics soak: 1000 colliders, 1000 steps, 10000 reads, 100 lifecycle cycles', async () => {
  const manager = new PhysicsManager();
  const handles = [];
  for (let i = 0; i < COLLIDERS; i += 1) {
    handles.push(manager.register(`c${i}`, makeOwner(`c${i}`), rectangle(2, 2), {
      x: i * 10,
      y: 0,
      velocityX: i % 2 === 0 ? 1 : -1,
      velocityY: 0,
      bodyType: i % 5 === 0 ? 'STATIC' : (i % 3 === 0 ? 'DYNAMIC' : 'KINEMATIC'),
      mass: 1 + (i % 4),
      restitution: (i % 10) / 10
    }));
  }
  for (let i = 0; i < STEPS; i += 1) {
    manager.step(0.016);
  }

  const sample = manager.getState(handles[0]);
  assert.ok(Object.isFrozen(sample));
  assert.equal(manager.diagnostics.stepCount, STEPS);
  assert.equal(manager.diagnostics.colliderCount, COLLIDERS);

  const obs1 = manager.collisions();
  const obs2 = manager.collisions();
  assert.equal(obs1, obs2);
  assert.ok(Object.isFrozen(obs1));
  assert.ok(Object.isFrozen(obs1.currentPairs));

  const seqBeforeReads = manager.diagnostics.lastOperation.sequence;
  const start = performance.now();
  for (let i = 0; i < READS; i += 1) {
    const h = handles[i % handles.length];
    if (i % 3 === 0) manager.getState(h);
    else if (i % 3 === 1) manager.collisions();
    else manager.diagnostics;
  }
  const mean = (performance.now() - start) / READS;
  assert.ok(mean < BUDGET_MS, `mean read handoff ${mean}ms exceeded ${BUDGET_MS}ms`);
  assert.equal(manager.diagnostics.lastOperation.sequence, seqBeforeReads);

  for (let cycle = 0; cycle < CYCLES; cycle += 1) {
    const { engine, document: documentObject } = harness();
    const m = new PhysicsManager();
    const h = m.register('a', makeOwner(), rectangle(), { x: 0, y: 0, velocityX: 1 });
    engine.attachPhysics(m);
    await engine.initialize();
    engine.start();
    engine.pause();
    engine.resume();
    documentObject.setVisibility(true);
    documentObject.setVisibility(false);
    engine.stop();
    assert.deepEqual(m.getState(h).id, 1);
    engine.dispose();
    assert.equal(m.state, PhysicsManagerState.DISPOSED);
  }

  // late/release safety sample
  const released = manager.register('released', makeOwner(), rectangle());
  manager.release(released);
  assert.throws(() => manager.getState(released));
  assert.deepEqual(manager.getState(handles[0]).id, sample.id);
});
