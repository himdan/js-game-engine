import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ERROR_CODES, Engine, LifecycleState, ManagerState, SceneManager, SceneState } from '../../src/index.js';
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
  return { engine, manager, scheduler };
}

test('engine disposal maps to manager disposal with no later frames', async () => {
  const { engine, manager, scheduler } = await harness();
  const log = [];
  const first = new FakeScene('first', { log });
  const second = new FakeScene('second', { log });
  manager.register(first);
  manager.register(second);
  await engine.initialize();
  manager.activate('first');
  engine.setUpdateHook(() => {});
  engine.setRenderHook(() => {});
  engine.start();
  scheduler.flush(0);
  scheduler.flush(16);
  const before = log.length;
  assert.equal(first.notificationCount('onUpdate'), 2);
  assert.equal(first.notificationCount('onRender'), 2);

  engine.dispose();

  assert.equal(engine.state, LifecycleState.DISPOSED);
  assert.equal(manager.state, ManagerState.DISPOSED);
  assert.equal(first.state, SceneState.DISPOSED);
  assert.equal(second.state, SceneState.DISPOSED);
  assert.equal(first.disposeCalls, 1);
  assert.equal(second.disposeCalls, 1);
  assert.equal(scheduler.pendingCount, 0);
  assert.equal(log.length, before + 2);
  assert.deepEqual(log.slice(before).map((entry) => entry.notification), [
    'onDispose',
    'onDispose'
  ]);

  assert.throws(() => scheduler.flush(32), /No frame is scheduled/);
  assert.equal(log.length, before + 2);
  assert.equal(first.notificationCount('onUpdate'), 2);
  assert.equal(first.notificationCount('onRender'), 2);
  assert.equal(second.notificationCount('onUpdate'), 0);
});

test('terminal operations reject after engine disposal while diagnostics remain readable', async () => {
  const { engine, manager } = await harness();
  const scene = new FakeScene('main');
  manager.register(scene);
  await engine.initialize();
  manager.activate('main');
  const transition = manager.diagnostics.lastTransition;
  engine.dispose();

  assert.equal(manager.diagnostics.state, ManagerState.DISPOSED);
  assert.deepEqual(manager.diagnostics.sceneNames, []);
  assert.equal(manager.diagnostics.activeScene, null);
  assert.deepEqual(manager.diagnostics.lastTransition, transition);
  for (const operation of [
    () => manager.register(new SceneManager()),
    () => manager.activate('main'),
    () => manager.attach(),
    () => manager.suspend(),
    () => manager.resume(),
    () => manager.update(timing(1)),
    () => manager.render(),
    () => manager.disposeScene('main'),
    () => manager.dispose()
  ]) {
    assert.throws(
      operation,
      (error) => error.code === 'MANAGER_DISPOSED' && error.phase !== undefined
    );
  }
});

test('direct manager disposal while the engine runs stops the loop on the next frame', async () => {
  let captured = null;
  const { engine, manager, scheduler } = await harness();
  const scene = new FakeScene('main');
  manager.register(scene);
  await engine.initialize();
  manager.activate('main');
  engine.setUpdateHook(() => {});
  engine.setRenderHook(() => {});
  engine._loop._onError = (error) => {
    captured = error;
  };
  engine.start();
  scheduler.flush(0);
  assert.equal(engine.state, LifecycleState.RUNNING);

  manager.dispose();
  assert.equal(manager.state, ManagerState.DISPOSED);
  assert.equal(engine.state, LifecycleState.RUNNING);

  scheduler.flush(16);

  assert.ok(captured);
  assert.equal(captured.code, ERROR_CODES.RUNTIME_FAILURE);
  assert.equal(captured.phase, 'update');
  assert.equal(engine.state, LifecycleState.RUNNING);
  assert.equal(engine._loop.isScheduled, false);
  assert.equal(scheduler.pendingCount, 0);
  assert.equal(scene.notificationCount('onUpdate'), 1);
  assert.equal(scene.notificationCount('onRender'), 1);
  assert.equal(scene.disposeCalls, 1);
  assert.equal(manager.diagnostics.state, ManagerState.DISPOSED);
});
