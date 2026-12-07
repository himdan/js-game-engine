import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Engine, EventManager, PhysicsManager } from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';
import { createFakeEventManager, makeOwner, rectangle } from '../fakes/physics-fixtures.js';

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

test('physics publishes frozen collision and trigger events when 012 manager attached', async () => {
  const { engine } = harness();
  const physics = new PhysicsManager();
  const events = new EventManager({ capacity: 16, stage: 'postUpdate' });
  engine.attachEvents(events);
  engine.attachPhysics(physics);
  await engine.initialize();
  const a = physics.register('a', makeOwner('a'), rectangle(10, 10), { x: 0, y: 0, bodyType: 'DYNAMIC', velocityX: 20 });
  const b = physics.register('b', makeOwner('b'), rectangle(10, 10), { x: 14, y: 0, trigger: true, bodyType: 'STATIC' });
  physics.step(1);
  const drained = events.drain();
  const triggerEvt = drained.find((e) => e.type === 'physics:trigger');
  assert.ok(triggerEvt, `expected trigger event, got ${JSON.stringify(drained)}`);
  assert.ok(Object.isFrozen(triggerEvt));
  assert.ok(Object.isFrozen(triggerEvt.payload));
  assert.deepEqual([...triggerEvt.payload.pair], [a.id, b.id].sort((x, y) => x - y));
  assert.equal(triggerEvt.payload.kind, 'trigger');
});

test('physics observation works when events detached and queue-full is contained', async () => {
  const { engine } = harness();
  const physics = new PhysicsManager();
  const events = createFakeEventManager({ failPublish: true });
  engine.attachPhysics(physics);
  await engine.initialize();
  physics.setEventTarget(events);
  const a = physics.register('a', makeOwner(), rectangle(10, 10), { x: 0, y: 0, bodyType: 'DYNAMIC', velocityX: 20 });
  const b = physics.register('b', makeOwner(), rectangle(10, 10), { x: 14, y: 0, trigger: true, bodyType: 'STATIC' });
  physics.step(1);
  const obs = physics.collisions();
  assert.equal(obs.enteredCount >= 1, true, JSON.stringify(obs));
  assert.deepEqual([...obs.currentPairs[0] ? [obs.currentPairs[0].firstId, obs.currentPairs[0].secondId] : []], [a.id, b.id]);
  const diag = physics.diagnostics;
  assert.equal(diag.lastFailure.code, 'QUEUE_FULL');
  assert.equal(diag.lastFailure.phase, 'publish');
});
