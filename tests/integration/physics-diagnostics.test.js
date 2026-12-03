import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Engine, PhysicsManager, PhysicsManagerState } from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';
import { makeOwner, rectangle } from '../fakes/physics-fixtures.js';

function harness() {
  const surface = new FakeRenderingSurface();
  const scheduler = new FakeFrameScheduler();
  const renderer = new FakeRenderer();
  const documentObject = new FakeDocument({ elements: new Map([['#game', surface]]) });
  const engine = new Engine({ canvas: '#game' }, {
    document: documentObject, clock: new FakeClock(0), scheduler, renderer, logger: { debug() {} }
  });
  return { engine };
}

test('engine exposes physics diagnostics and reads remain observational', async () => {
  const { engine } = harness();
  const physics = new PhysicsManager();
  engine.attachPhysics(physics);
  await engine.initialize();
  const a = physics.register('a', makeOwner(), rectangle(), { x: 0, y: 0, velocityX: 1 });
  physics.register('b', makeOwner(), rectangle(), { x: 0, y: 0 });
  physics.step(1);

  const d = engine.physics.diagnostics;
  assert.equal(d.state, PhysicsManagerState.ACTIVE);
  assert.equal(d.colliderCount, 2);
  assert.deepEqual([...d.colliderIds], [1, 2]);
  assert.equal(d.stepCount, 1);
  assert.equal(d.currentPairCount, 1);
  assert.equal(d.lastOperation.operation, 'step');
  assert.ok(Object.isFrozen(d));

  const seq = physics.diagnostics.lastOperation.sequence;
  physics.getState(a);
  physics.collisions();
  physics.colliderIds;
  physics.diagnostics;
  assert.equal(physics.diagnostics.lastOperation.sequence, seq);

  engine.dispose();
  assert.equal(engine.physics.diagnostics.state, PhysicsManagerState.DISPOSED);
});
