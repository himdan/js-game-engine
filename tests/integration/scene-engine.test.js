import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  Engine,
  EngineError,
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

function harness(dependencies = {}) {
  const renderingSurface = new FakeRenderingSurface();
  const scheduler = new FakeFrameScheduler();
  const renderer = new FakeRenderer();
  const documentObject = new FakeDocument({
    elements: new Map([['#game', renderingSurface]])
  });
  const engine = new Engine(
    { canvas: '#game' },
    {
      document: documentObject,
      clock: new FakeClock(0),
      scheduler,
      renderer,
      logger: { debug() {} },
      ...dependencies
    }
  );
  return { engine, scheduler, renderer, document: documentObject };
}

test('attachScenes maps engine lifecycle to scene state and preserves engine diagnostics', async () => {
  const { engine, scheduler } = harness();
  const manager = new SceneManager();
  const log = [];
  const scene = new FakeScene('main', { log });
  const infoKeys = Object.keys(engine.info);

  assert.equal(engine.scenes, null);
  assert.equal(engine.attachScenes(manager), engine);
  assert.equal(engine.scenes, manager);
  assert.throws(
    () => engine.attachScenes(new SceneManager()),
    (error) => error instanceof EngineError && error.code === 'INVALID_TRANSITION'
  );
  assert.equal(manager.state, ManagerState.DETACHED);
  manager.register(scene);

  await engine.initialize();
  assert.equal(manager.state, ManagerState.ACTIVE);
  assert.deepEqual(log, []);

  manager.activate('main');
  assert.equal(manager.activeScene, 'main');
  assert.deepEqual(log.map((entry) => entry.notification), ['onEnter']);
  engine.setUpdateHook(() => {});
  engine.setRenderHook(() => {});
  engine.start();

  scheduler.flush(0);
  scheduler.flush(16);
  assert.equal(scene.notificationCount('onUpdate'), 2);
  assert.equal(scene.notificationCount('onRender'), 2);

  engine.pause();
  assert.equal(engine.state, LifecycleState.PAUSED);
  assert.equal(manager.state, ManagerState.SUSPENDED);
  assert.equal(scene.state, SceneState.SUSPENDED);
  assert.equal(scheduler.pendingCount, 0);
  const pausedLogLength = log.length;
  assert.throws(
    () => manager.activate('main'),
    (error) => error.code === 'SCENE_PAUSED' && error.field === 'main'
  );
  assert.equal(log.length, pausedLogLength);

  engine.resume();
  assert.equal(manager.state, ManagerState.ACTIVE);
  assert.equal(scene.state, SceneState.ACTIVE);
  assert.equal(log.length, pausedLogLength);
  scheduler.flush(32);
  assert.equal(scene.notificationCount('onUpdate'), 3);
  assert.equal(scene.notificationCount('onEnter'), 1);

  engine.stop();
  assert.equal(manager.state, ManagerState.SUSPENDED);
  assert.equal(scene.state, SceneState.SUSPENDED);
  assert.equal(scheduler.pendingCount, 0);

  engine.dispose();
  assert.equal(engine.state, LifecycleState.DISPOSED);
  assert.equal(manager.state, ManagerState.DISPOSED);
  assert.equal(scene.state, SceneState.DISPOSED);
  assert.equal(scene.disposeCalls, 1);
  assert.equal(engine.scenes.diagnostics.state, ManagerState.DISPOSED);
  assert.deepEqual(Object.keys(engine.info), infoKeys);
});

test('visibility hide and show suspend and resume the same scene', async () => {
  const { engine, scheduler, document: documentObject } = harness();
  const manager = new SceneManager();
  const log = [];
  const scene = new FakeScene('main', { log });
  manager.register(scene);
  engine.attachScenes(manager);
  await engine.initialize();
  manager.activate('main');
  engine.start();
  scheduler.flush(0);

  documentObject.setVisibility(true);
  assert.equal(engine.state, LifecycleState.PAUSED);
  assert.equal(manager.state, ManagerState.SUSPENDED);
  assert.equal(scene.state, SceneState.SUSPENDED);
  const pausedLogLength = log.length;

  documentObject.setVisibility(false);
  assert.equal(engine.state, LifecycleState.RUNNING);
  assert.equal(manager.state, ManagerState.ACTIVE);
  assert.equal(scene.state, SceneState.ACTIVE);
  assert.equal(log.length, pausedLogLength);
  scheduler.flush(16);
  assert.equal(scene.notificationCount('onUpdate'), 2);

  engine.dispose();
});

test('a failed engine initialization leaves the manager detached and retry can attach it', async () => {
  let attempts = 0;
  const { engine, renderer } = harness();
  const originalInitialize = renderer.initialize.bind(renderer);
  renderer.initialize = async (...args) => {
    attempts += 1;
    if (attempts === 1) {
      throw new Error('renderer unavailable');
    }
    return originalInitialize(...args);
  };
  const manager = new SceneManager();
  const scene = new FakeScene('main');
  manager.register(scene);
  engine.attachScenes(manager);

  await assert.rejects(() => engine.initialize());
  assert.equal(manager.state, ManagerState.DETACHED);
  assert.equal(scene.state, SceneState.REGISTERED);
  assert.equal(scene.events.length, 0);

  await engine.initialize();
  assert.equal(manager.state, ManagerState.ACTIVE);
  assert.equal(scene.events.length, 0);
  engine.dispose();
});

test('an engine without scenes keeps feature 001 behavior', async () => {
  const { engine, scheduler } = harness();
  const observed = [];
  engine.setUpdateHook(() => observed.push('update'));
  engine.setRenderHook(() => observed.push('render'));

  await engine.initialize();
  assert.equal(engine.scenes, null);
  engine.start();
  scheduler.flush(0);
  assert.deepEqual(observed, ['update', 'render']);
  engine.dispose();
});
