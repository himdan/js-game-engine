import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Engine, LifecycleState } from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';

function createHarness(overrides = {}, dependencies = {}) {
  const surface = new FakeRenderingSurface();
  const clock = new FakeClock(0);
  const scheduler = new FakeFrameScheduler();
  const documentObject = new FakeDocument({ elements: new Map([['#game', surface]]) });
  const renderer = new FakeRenderer();
  const logger = { debug() {} };
  const engine = new Engine(
    { canvas: '#game', ...overrides },
    { document: documentObject, clock, scheduler, renderer, logger, ...dependencies }
  );
  return { engine, surface, clock, scheduler, documentObject, renderer, logger };
}

async function initialized(overrides = {}, dependencies = {}) {
  const harness = createHarness(overrides, dependencies);
  await harness.engine.initialize();
  return harness;
}

test('start schedules exactly one frame and timing precedes update and render', async () => {
  const { engine, scheduler } = await initialized();
  const events = [];

  engine.setUpdateHook((record) => {
    events.push({ phase: 'update', frame: record.frameNumber, delta: record.deltaTime });
  });
  engine.setRenderHook((record) => {
    events.push({ phase: 'render', frame: record.frameNumber, delta: record.deltaTime });
  });

  engine.start();
  assert.equal(scheduler.requestCount, 1);
  assert.equal(scheduler.pendingCount, 1);

  scheduler.flush(0);
  assert.deepEqual(events, [
    { phase: 'update', frame: 1, delta: 0 },
    { phase: 'render', frame: 1, delta: 0 }
  ]);
  assert.equal(scheduler.pendingCount, 1);
  assert.equal(scheduler.requestCount, 2);

  scheduler.flush(16);
  assert.equal(events[2].phase, 'update');
  assert.equal(events[2].frame, 2);
  assert.equal(events[3].phase, 'render');
});

test('repeated start calls do not create duplicate loops', async () => {
  const { engine, scheduler } = await initialized();
  engine.start();
  engine.start();
  engine.start();

  assert.equal(scheduler.requestCount, 1);
  assert.equal(scheduler.pendingCount, 1);
  assert.equal(engine.state, LifecycleState.RUNNING);
});

test('renderer clears the surface on each frame with the configured color', async () => {
  const { engine, scheduler, renderer, surface } = await initialized({
    backgroundColor: '#abcdef'
  });

  engine.start();
  scheduler.flush(0);
  scheduler.flush(16);

  assert.deepEqual(renderer.beginFrameCalls, ['#abcdef', '#abcdef']);
  assert.equal(renderer.endFrameCalls, 2);
  assert.deepEqual(renderer.resizeCalls, [{ width: 1280, height: 720 }]);
});

test('an update hook failure surfaces RUNTIME_FAILURE and stops the loop', async () => {
  const { engine, scheduler } = await initialized();
  engine.setUpdateHook(() => {
    throw new Error('update exploded');
  });
  engine.start();

  assert.throws(
    () => scheduler.flush(0),
    (error) => {
      assert.equal(error.code, 'RUNTIME_FAILURE');
      assert.equal(error.phase, 'update');
      assert.equal(error.details.message, 'update exploded');
      return true;
    }
  );
  assert.equal(scheduler.pendingCount, 0);
  assert.equal(engine.lastError.code, 'RUNTIME_FAILURE');
  assert.equal(engine.info.frameNumber, 1);
});

test('a render hook failure surfaces RUNTIME_FAILURE and stops the loop', async () => {
  const { engine, scheduler } = await initialized();
  engine.setRenderHook(() => {
    throw new Error('render exploded');
  });
  engine.start();

  assert.throws(
    () => scheduler.flush(0),
    (error) => {
      assert.equal(error.code, 'RUNTIME_FAILURE');
      assert.equal(error.phase, 'render');
      assert.equal(error.details.message, 'render exploded');
      return true;
    }
  );
  assert.equal(scheduler.pendingCount, 0);
});

test('pause cancels the frame and resume resets timing after long inactivity', async () => {
  const { engine, scheduler, clock } = await initialized();
  const deltas = [];
  engine.setUpdateHook((record) => deltas.push(record.deltaTime));

  engine.start();
  scheduler.flush(0);
  engine.pause();
  assert.equal(engine.state, LifecycleState.PAUSED);
  assert.equal(scheduler.pendingCount, 0);

  clock.advance(60_000);
  engine.resume();
  assert.equal(engine.state, LifecycleState.RUNNING);
  assert.equal(scheduler.pendingCount, 1);

  scheduler.flush(60_000);
  scheduler.flush(60_016);
  assert.deepEqual(deltas, [0, 0, 0.016]);
});

test('repeated pause and resume calls are safe and create no duplicate loops', async () => {
  const { engine, scheduler } = await initialized();
  engine.start();
  scheduler.flush(0);

  engine.pause();
  engine.pause();
  assert.equal(scheduler.pendingCount, 0);

  engine.resume();
  engine.resume();
  assert.equal(scheduler.requestCount, 3);
  assert.equal(scheduler.pendingCount, 1);
});

test('stop is terminal, cancels the pending frame and rejects restart', async () => {
  const { engine, scheduler } = await initialized();
  engine.start();
  scheduler.flush(0);

  engine.stop();
  assert.equal(engine.state, LifecycleState.STOPPED);
  assert.equal(scheduler.pendingCount, 0);
  assert.equal(scheduler.cancelCount, 1);

  assert.throws(
    () => engine.start(),
    (error) => error.code === 'INVALID_TRANSITION'
  );
});

test('stop from a paused state also cancels pending work', async () => {
  const { engine, scheduler } = await initialized();
  engine.start();
  scheduler.flush(0);
  engine.pause();
  engine.stop();

  assert.equal(engine.state, LifecycleState.STOPPED);
  assert.equal(scheduler.pendingCount, 0);
});

test('dispose from RUNNING releases scheduling, listeners and renderer', async () => {
  const { engine, scheduler, documentObject, renderer } = await initialized();
  engine.start();
  scheduler.flush(0);

  engine.dispose();

  assert.equal(engine.state, LifecycleState.DISPOSED);
  assert.equal(scheduler.pendingCount, 0);
  assert.equal(documentObject.listenerCount, 0);
  assert.equal(renderer.disposeCalls, 1);
});

test('dispose from PAUSED and STOPPED is safe', async () => {
  const paused = await initialized();
  paused.engine.start();
  paused.scheduler.flush(0);
  paused.engine.pause();
  paused.engine.dispose();
  assert.equal(paused.renderer.disposeCalls, 1);

  const stopped = await initialized();
  stopped.engine.start();
  stopped.engine.stop();
  stopped.engine.dispose();
  assert.equal(stopped.renderer.disposeCalls, 1);
});

test('operations after disposal are rejected with DISPOSED', async () => {
  const { engine } = await initialized();
  engine.dispose();

  await assert.rejects(
    () => engine.initialize(),
    (error) => error.code === 'DISPOSED'
  );

  for (const operation of [
    () => engine.start(),
    () => engine.pause(),
    () => engine.resume(),
    () => engine.stop(),
    () => engine.dispose(),
    () => engine.setUpdateHook(() => {}),
    () => engine.setRenderHook(() => {})
  ]) {
    assert.throws(
      operation,
      (error) => error.code === 'DISPOSED'
    );
  }
});

test('visibility suspension pauses only auto-suspended instances', async () => {
  const { engine, scheduler, documentObject } = await initialized();
  engine.start();
  scheduler.flush(0);

  documentObject.setVisibility(true);
  assert.equal(engine.state, LifecycleState.PAUSED);
  assert.equal(scheduler.pendingCount, 0);

  documentObject.setVisibility(false);
  assert.equal(engine.state, LifecycleState.RUNNING);
  assert.equal(scheduler.pendingCount, 1);
});

test('a manual pause survives a hide and show cycle', async () => {
  const { engine, documentObject } = await initialized();
  engine.start();
  engine.pause();

  documentObject.setVisibility(true);
  documentObject.setVisibility(false);

  assert.equal(engine.state, LifecycleState.PAUSED);
});

test('backgroundBehavior continue does not attach visibility listeners', async () => {
  const { engine, documentObject, scheduler } = await initialized({
    backgroundBehavior: 'continue'
  });
  engine.start();

  assert.equal(documentObject.listenerCount, 0);
  documentObject.setVisibility(true);
  assert.equal(engine.state, LifecycleState.RUNNING);
  assert.equal(scheduler.pendingCount, 1);
});
