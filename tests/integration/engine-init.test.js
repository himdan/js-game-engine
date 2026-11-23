import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Engine, EngineError, LifecycleState } from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';

function createHarness(overrides = {}) {
  const surface = new FakeRenderingSurface();
  const clock = new FakeClock(1000);
  const scheduler = new FakeFrameScheduler();
  const documentObject = new FakeDocument({ elements: new Map([['#game', surface]]) });
  const logger = { debug() {} };
  const engine = new Engine({ canvas: surface, ...overrides }, {
    document: documentObject,
    clock,
    scheduler,
    logger
  });
  return { engine, surface, clock, scheduler, documentObject };
}

test('initializes a valid surface without starting a Game Loop', async () => {
  const { engine, surface, scheduler } = createHarness();
  await engine.initialize();

  assert.equal(engine.state, LifecycleState.INITIALIZED);
  assert.equal(scheduler.pendingCount, 0);
  assert.equal(surface.width, 1280);
  assert.equal(surface.height, 720);
});

test('applies a supported configuration and selector-based surface', async () => {
  const surface = new FakeRenderingSurface();
  const documentObject = new FakeDocument({ elements: new Map([['#game', surface]]) });
  const scheduler = new FakeFrameScheduler();
  const engine = new Engine(
    {
      canvas: '#game',
      width: 800,
      height: 600,
      backgroundColor: '#123456',
      targetFPS: 30
    },
    {
      document: documentObject,
      clock: new FakeClock(0),
      scheduler,
      logger: { debug() {} }
    }
  );

  await engine.initialize();
  engine.start();
  scheduler.flush(0);
  assert.equal(engine.config.width, 800);
  assert.equal(engine.config.targetFPS, 30);
  assert.equal(surface.width, 800);
  assert.equal(surface.context.fillStyle, '#123456');
});

test('autoStart starts the loop only when explicitly enabled', async () => {
  const { engine, scheduler } = createHarness({ autoStart: true });
  await engine.initialize();

  assert.equal(engine.state, LifecycleState.RUNNING);
  assert.equal(scheduler.pendingCount, 1);
});

test('invalid rendering surface rejects with an actionable EngineError', async () => {
  const documentObject = new FakeDocument();
  const engine = new Engine(
    { canvas: { getContext: () => null } },
    {
      document: documentObject,
      clock: new FakeClock(0),
      scheduler: new FakeFrameScheduler(),
      logger: { debug() {} }
    }
  );

  await assert.rejects(
    () => engine.initialize(),
    (error) => {
      assert.ok(error instanceof EngineError);
      assert.equal(error.code, 'INITIALIZATION_FAILED');
      return true;
    }
  );
});

test('invalid configuration rejects with INVALID_CONFIG', () => {
  const { surface } = createHarness();
  assert.throws(
    () => new Engine({ canvas: surface, width: -1 }, { logger: { debug() {} } }),
    (error) => {
      assert.ok(error instanceof EngineError);
      assert.equal(error.code, 'INVALID_CONFIG');
      return true;
    }
  );
});
