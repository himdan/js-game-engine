import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Engine, EventManager, LifecycleState } from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';

function harness() {
  const surface = new FakeRenderingSurface();
  const scheduler = new FakeFrameScheduler();
  const renderer = new FakeRenderer();
  const documentObject = new FakeDocument({ elements: new Map([['#game', surface]]) });
  const engine = new Engine({ canvas: '#game' }, {
    document: documentObject,
    clock: new FakeClock(0),
    scheduler,
    renderer,
    logger: { debug() {} }
  });
  return { engine, scheduler };
}

test('engine lifecycle publishes frozen events in order when event manager attached', async () => {
  const { engine } = harness();
  const events = new EventManager({ capacity: 16 });
  engine.attachEvents(events);
  await engine.initialize();
  engine.start();
  engine.pause();
  engine.resume();
  engine.stop();
  await engine.dispose();

  const snap = events.snapshot();
  assert.deepEqual(snap.map((e) => e.type), [
    'engine:init', 'engine:start', 'engine:pause', 'engine:resume', 'engine:stop', 'engine:dispose'
  ]);
  for (const e of snap) {
    assert.ok(Object.isFrozen(e));
    assert.ok(Object.isFrozen(e.payload));
    assert.equal(typeof e.payload.sequence, 'number');
    assert.equal(typeof e.payload.phase, 'string');
  }
});

test('engine.info remains unchanged with events attached', async () => {
  const { engine } = harness();
  const beforeKeys = Object.keys(engine.info).sort();
  const events = new EventManager({ capacity: 16 });
  engine.attachEvents(events);
  await engine.initialize();
  engine.start();
  engine.pause();
  const afterKeys = Object.keys(engine.info).sort();
  assert.deepEqual(afterKeys, beforeKeys);
  assert.equal(Object.prototype.hasOwnProperty.call(engine.info, 'events'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(engine.info, 'event'), false);
  engine.stop();
  await engine.dispose();
});

test('detached event manager does not change engine behavior', async () => {
  const { engine } = harness();
  await engine.initialize();
  engine.start();
  engine.pause();
  engine.resume();
  engine.stop();
  await engine.dispose();
  assert.equal(engine.state, LifecycleState.DISPOSED);
  assert.equal(engine.events, null);
});

test('disposed manager during lifecycle is tolerated', async () => {
  const { engine } = harness();
  const events = new EventManager({ capacity: 16 });
  engine.attachEvents(events);
  await engine.initialize();
  events.dispose();
  engine.start();
  engine.stop();
  await engine.dispose();
  assert.equal(engine.state, LifecycleState.DISPOSED);
});

test('rejected transitions publish no events', async () => {
  const { engine } = harness();
  const events = new EventManager({ capacity: 16 });
  engine.attachEvents(events);
  const before = events.snapshot().length;
  assert.throws(() => engine.resume()); // CREATED -> RUNNING invalid
  assert.equal(events.snapshot().length, before);
  await engine.initialize();
  const afterInit = events.snapshot().length;
  await assert.rejects(() => engine.initialize()); // INITIALIZED -> INITIALIZED invalid
  assert.equal(events.snapshot().length, afterInit);
  await engine.dispose();
});
