import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  Engine,
  LifecycleState,
  ManagerState,
  SceneManager,
  SceneState
} from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';
import { FakeScene } from '../fakes/FakeScene.js';

function timing(frameNumber) {
  return {
    frameNumber,
    deltaTime: 1 / 60,
    timestamp: frameNumber * (1000 / 60),
    elapsedRuntime: frameNumber * (1000 / 60),
    fps: 60
  };
}

async function harness() {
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
  const manager = new SceneManager();
  engine.attachScenes(manager);
  await engine.initialize();
  return { engine, manager, scheduler };
}

test('engine scene diagnostics mirror manager diagnostics without changing engine.info', async () => {
  const { engine, manager, scheduler } = await harness();
  const infoKeys = Object.keys(engine.info);
  const log = [];
  const first = new FakeScene('first', { log });
  const second = new FakeScene('second', { log });
  manager.register(first);
  manager.register(second);

  assert.deepEqual(engine.scenes.diagnostics.sceneNames, ['first', 'second']);
  assert.equal(engine.scenes.diagnostics.activeScene, null);
  assert.deepEqual(Object.keys(engine.info), infoKeys);

  manager.activate('first', timing(0));
  assert.equal(engine.scenes.diagnostics, manager.diagnostics);
  assert.equal(engine.scenes.diagnostics.activeScene, 'first');
  assert.equal(engine.scenes.diagnostics.lastTransition.outcome, 'success');
  assert.equal(engine.scenes.diagnostics.lastTransition.to, 'first');
  assert.deepEqual(Object.keys(engine.info), infoKeys);

  assert.throws(() => manager.activate('missing', timing(1)));
  const rejected = engine.scenes.diagnostics.lastTransition;
  assert.equal(rejected.outcome, 'rejected');
  assert.equal(rejected.code, 'UNKNOWN_SCENE');
  assert.equal(rejected.phase, 'activate');
  assert.equal(rejected.field, 'missing');

  first.failOn('onUpdate', new Error('update boom'));
  engine.setUpdateHook(() => {});
  engine.setRenderHook(() => {});
  engine.start();
  scheduler.flush(16);
  assert.deepEqual(engine.scenes.diagnostics.lastNotificationFailure, {
    code: 'NOTIFICATION_FAILED',
    message: 'update boom',
    phase: 'update',
    field: 'first',
    notification: 'onUpdate',
    frameNumber: 1
  });
  assert.equal(engine.scenes.diagnostics.activeScene, 'first');
  assert.deepEqual(Object.keys(engine.info), infoKeys);

  const logLength = log.length;
  for (let index = 0; index < 5; index += 1) {
    assert.equal(engine.scenes.diagnostics, manager.diagnostics);
  }
  assert.equal(log.length, logLength);

  engine.dispose();
  assert.equal(engine.state, LifecycleState.DISPOSED);
  assert.equal(engine.scenes.diagnostics.state, ManagerState.DISPOSED);
  assert.deepEqual(engine.scenes.diagnostics.sceneNames, []);
  assert.equal(engine.scenes.diagnostics.activeScene, null);
  assert.deepEqual(Object.keys(engine.info), infoKeys);
  assert.equal(first.state, SceneState.DISPOSED);
});

test('an engine with no attached scenes has no scene diagnostics surface', async () => {
  const surface = new FakeRenderingSurface();
  const engine = new Engine(
    { canvas: '#game' },
    {
      document: new FakeDocument({ elements: new Map([['#game', surface]]) }),
      clock: new FakeClock(0),
      scheduler: new FakeFrameScheduler(),
      renderer: new FakeRenderer(),
      logger: { debug() {} }
    }
  );
  await engine.initialize();
  assert.equal(engine.scenes, null);
  engine.dispose();
});
