import assert from 'node:assert/strict';
import { test } from 'node:test';
import { performance } from 'node:perf_hooks';
import { ManagerState, SceneManager, SceneState } from '../../src/index.js';
import { FakeScene } from '../fakes/FakeScene.js';

const SCENES = 50;
const SWITCHES = 1000;
const FRAMES = 10000;
const CYCLES = 100;
const BUDGET_MS = 0.167; // 1 percent of the 16.67 ms frame budget

function timing(frameNumber) {
  return {
    frameNumber,
    deltaTime: 1 / 60,
    timestamp: frameNumber * (1000 / 60),
    elapsedRuntime: frameNumber * (1000 / 60),
    fps: 60
  };
}

test('50 scenes, 1,000 switches, 10,000 frames and 100 pause/resume cycles stay bounded and fast', () => {
  const log = [];
  const manager = new SceneManager();
  manager.attach();
  const scenes = [];
  for (let index = 0; index < SCENES; index += 1) {
    const scene = new FakeScene(`scene-${index}`, { log });
    scenes.push(scene);
    manager.register(scene);
  }
  assert.equal(manager.sceneNames.length, SCENES);
  assert.equal(manager.activeScene, null);

  manager.activate('scene-0', timing(0));

  let orderedSwitches = 0;
  for (let step = 1; step <= SWITCHES; step += 1) {
    const from = `scene-${(step - 1) % SCENES}`;
    const to = `scene-${step % SCENES}`;
    manager.activate(to, timing(step));
    const transition = manager.diagnostics.lastTransition;
    assert.deepEqual(transition.order, [
      { notification: 'onExit', scene: from },
      { notification: 'onEnter', scene: to }
    ]);
    assert.equal(manager.activeScene, to);
    assert.equal(
      scenes.filter((scene) => scene.state === SceneState.ACTIVE).length,
      1
    );
    orderedSwitches += 1;
  }
  assert.equal(orderedSwitches, SWITCHES);

  const start = performance.now();
  for (let frame = SWITCHES + 1; frame <= SWITCHES + FRAMES; frame += 1) {
    manager.update(timing(frame));
    manager.render();
  }
  const elapsed = performance.now() - start;
  const mean = elapsed / FRAMES;
  assert.ok(
    mean < BUDGET_MS,
    `mean ${mean.toFixed(4)} ms exceeds ${BUDGET_MS} ms`
  );

  const active = scenes.find((scene) => scene.name === manager.activeScene);
  assert.ok(active);
  const activeName = active.name;
  const entersBefore = active.notificationCount('onEnter');
  const logBeforeCycles = log.length;
  for (let cycle = 0; cycle < CYCLES; cycle += 1) {
    manager.suspend();
    assert.equal(manager.activeScene, null);
    manager.resume();
    assert.equal(manager.activeScene, activeName);
    assert.ok(Object.isFrozen(manager.diagnostics));
  }
  assert.equal(active.notificationCount('onEnter'), entersBefore);
  assert.equal(log.length, logBeforeCycles);

  const snapshot = manager.diagnostics;
  assert.deepEqual(Object.keys(snapshot), [
    'state',
    'sceneNames',
    'activeScene',
    'lastTransition',
    'lastNotificationFailure'
  ]);
  assert.equal(snapshot.sceneNames.length, SCENES);
  assert.ok(Object.isFrozen(snapshot.sceneNames));
  assert.equal(snapshot.state, ManagerState.ACTIVE);
  assert.equal(snapshot.activeScene, activeName);
  assert.ok(snapshot.lastTransition.order.length <= 2);
  assert.equal(snapshot.lastNotificationFailure, null);

  manager.dispose();
  assert.equal(manager.state, ManagerState.DISPOSED);
  assert.equal(manager.diagnostics.state, ManagerState.DISPOSED);
  assert.deepEqual(manager.diagnostics.sceneNames, []);
  assert.equal(manager.diagnostics.activeScene, null);
  assert.equal(
    scenes.filter((scene) => scene.disposeCalls === 1).length,
    SCENES
  );

  const logBeforeDisposed = log.length;
  for (let frame = 0; frame < 100; frame += 1) {
    assert.throws(
      () => manager.update(timing(SWITCHES + FRAMES + frame + 1)),
      (error) => error.code === 'MANAGER_DISPOSED'
    );
    assert.throws(
      () => manager.render(),
      (error) => error.code === 'MANAGER_DISPOSED'
    );
  }
  assert.equal(log.length, logBeforeDisposed);

  const fresh = new SceneManager();
  assert.deepEqual(fresh.sceneNames, []);
  assert.equal(fresh.activeScene, null);
  assert.equal(fresh.diagnostics.state, ManagerState.DETACHED);
});
