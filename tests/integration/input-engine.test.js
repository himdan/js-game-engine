import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Engine, EngineError, InputController, InputState, LifecycleState } from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeEventSource } from '../fakes/FakeEventSource.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';
import { FakeInputSurface } from '../fakes/FakeInputSurface.js';

function harness(dependencies = {}) {
  const renderingSurface = new FakeRenderingSurface();
  const clock = new FakeClock(0);
  const scheduler = new FakeFrameScheduler();
  const documentObject = new FakeDocument({
    elements: new Map([['#game', renderingSurface]])
  });
  const renderer = new FakeRenderer();
  const source = new FakeEventSource();
  const surface = new FakeInputSurface();
  const input = new InputController({
    source,
    surface,
    bindings: { actions: { move: ['KeyW'] }, keyboardOnly: [] }
  });
  const engine = new Engine(
    { canvas: '#game' },
    { document: documentObject, clock, scheduler, renderer, logger: { debug() {} }, ...dependencies }
  );
  return { engine, input, source, scheduler, renderer, renderingSurface };
}

test('attachInput registers one controller and maps engine lifecycle to input', async () => {
  const { engine, input, source, scheduler } = harness();
  assert.equal(engine.input, null);

  engine.attachInput(input);
  assert.equal(engine.input, input);
  assert.throws(
    () => engine.attachInput(input),
    (error) => error instanceof EngineError && error.code === 'INVALID_TRANSITION'
  );
  assert.equal(input.state, InputState.DETACHED);

  await engine.initialize();
  assert.equal(input.state, InputState.ACTIVE);
  assert.equal(source.listenerCount, 1);

  engine.start();
  assert.equal(input.state, InputState.ACTIVE);
  assert.equal(source.listenerCount, 1);

  engine.pause();
  assert.equal(engine.state, LifecycleState.PAUSED);
  assert.equal(input.state, InputState.SUSPENDED);
  assert.equal(source.listenerCount, 0);

  engine.resume();
  assert.equal(input.state, InputState.ACTIVE);
  assert.equal(source.listenerCount, 1);

  engine.stop();
  assert.equal(input.state, InputState.SUSPENDED);
  assert.equal(source.listenerCount, 0);

  engine.dispose();
  assert.equal(input.state, InputState.DISPOSED);
  assert.equal(source.listenerCount, 0);
  assert.throws(
    () => input.beginCycle(),
    (error) => error.code === 'INPUT_DISPOSED'
  );
  assert.equal(scheduler.pendingCount, 0);
});

test('input begins its cycle before the update hook', async () => {
  const { engine, input, scheduler } = harness();
  engine.attachInput(input);
  await engine.initialize();

  const observed = [];
  engine.setUpdateHook(() => observed.push(input.snapshot.cycleNumber));
  engine.start();
  scheduler.flush(0);
  scheduler.flush(16);

  assert.deepEqual(observed, [1, 2]);
});

test('events arriving while the engine is paused do not affect game logic', async () => {
  const { engine, input, source, scheduler } = harness();
  engine.attachInput(input);
  await engine.initialize();
  engine.start();
  source.emitPress('KeyW').flush();
  scheduler.flush(0);
  assert.equal(input.snapshot.actions.move.active, true);

  engine.pause();
  source.emitRelease('KeyW').emitPress('KeyW').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.move.active, false);
  assert.equal(input.snapshot.actions.move.pressed, false);
});

test('a failed engine initialization leaves input detached', async () => {
  const failingRenderer = {
    initialize: async () => {
      throw new Error('renderer unavailable');
    },
    resize() {},
    beginFrame() {},
    endFrame() {},
    dispose() {}
  };
  const { engine, input, source } = harness({ renderer: failingRenderer });
  engine.attachInput(input);

  await assert.rejects(() => engine.initialize());
  assert.equal(input.state, InputState.DETACHED);
  assert.equal(source.listenerCount, 0);
});

test('engine initialization propagates an input capability failure', async () => {
  const { engine, input, scheduler } = harness();
  const failing = new InputController({
    source: {
      capabilities: ['event-source', 'pointer'],
      addEventListener() {},
      removeEventListener() {}
    },
    surface: new FakeInputSurface(),
    bindings: { actions: { move: ['KeyW'] }, keyboardOnly: [] }
  });
  engine.attachInput(failing);

  await assert.rejects(
    () => engine.initialize(),
    (error) => error.code === 'CAPABILITY_UNAVAILABLE' && error.field === 'keyboard'
  );
  assert.equal(input.state, InputState.DETACHED);
  assert.equal(failing.state, InputState.DETACHED);
  assert.equal(scheduler.pendingCount, 0);
});
