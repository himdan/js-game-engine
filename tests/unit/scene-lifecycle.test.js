import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ManagerState, SceneError, SceneManager, SceneState } from '../../src/index.js';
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

test('manager lifecycle transitions are explicit and idempotent only for attach', () => {
  const manager = new SceneManager();
  assert.equal(manager.state, ManagerState.DETACHED);
  assert.throws(
    () => manager.suspend(),
    (error) =>
      error instanceof SceneError &&
      error.code === 'INVALID_TRANSITION' &&
      error.phase === 'lifecycle' &&
      error.field === 'state' &&
      error.details.from === ManagerState.DETACHED &&
      error.details.to === ManagerState.SUSPENDED
  );
  assert.throws(
    () => manager.resume(),
    (error) => error.code === 'INVALID_TRANSITION'
  );

  assert.equal(manager.attach(), manager);
  assert.equal(manager.attach(), manager);
  assert.equal(manager.state, ManagerState.ACTIVE);
  assert.throws(
    () => manager.resume(),
    (error) => error.code === 'INVALID_TRANSITION'
  );

  manager.suspend();
  assert.equal(manager.state, ManagerState.SUSPENDED);
  assert.throws(
    () => manager.suspend(),
    (error) => error.code === 'INVALID_TRANSITION'
  );

  manager.resume();
  assert.equal(manager.state, ManagerState.ACTIVE);
  assert.equal(manager.attach(), manager);
  assert.equal(manager.state, ManagerState.ACTIVE);
});

test('suspend retains the active scene and no entry is replayed on resume', () => {
  const log = [];
  const scene = new FakeScene('main', { log });
  const manager = new SceneManager();
  manager.attach();
  manager.register(scene);
  manager.activate('main', timing(0));
  const active = manager._activeScene;
  const enters = scene.notificationCount('onEnter');

  manager.suspend();
  assert.equal(manager._activeScene, active);
  assert.equal(manager.state, ManagerState.SUSPENDED);
  assert.equal(scene.state, SceneState.SUSPENDED);
  assert.equal(manager.activeScene, null);
  assert.equal(manager.diagnostics.activeScene, null);
  assert.throws(
    () => manager.update(timing(1)),
    (error) => error.code === 'SCENE_PAUSED' && error.field === 'state'
  );
  assert.throws(
    () => manager.render(),
    (error) => error.code === 'SCENE_PAUSED'
  );

  assert.throws(
    () => manager.activate('main', timing(1)),
    (error) => error.code === 'SCENE_PAUSED' && error.field === 'main'
  );
  assert.throws(
    () => manager.activate('missing', timing(1)),
    (error) => error.code === 'SCENE_PAUSED' && error.field === 'missing'
  );
  assert.equal(manager._activeScene, active);
  assert.equal(scene.state, SceneState.SUSPENDED);

  manager.resume();
  assert.equal(manager.state, ManagerState.ACTIVE);
  assert.equal(manager._activeScene, active);
  assert.equal(scene.state, SceneState.ACTIVE);
  assert.equal(manager.activeScene, 'main');
  assert.equal(scene.notificationCount('onEnter'), enters);

  manager.update(timing(1));
  manager.render();
  assert.equal(scene.notificationCount('onUpdate'), 1);
  assert.equal(scene.notificationCount('onRender'), 1);
});

test('100 pause and resume cycles preserve the same scene with no paused notifications', () => {
  const log = [];
  const scene = new FakeScene('main', { log });
  const manager = new SceneManager();
  manager.attach();
  manager.register(scene);
  manager.activate('main', timing(0));
  const active = manager._activeScene;
  const before = log.length;

  for (let cycle = 0; cycle < 100; cycle += 1) {
    manager.suspend();
    assert.equal(manager.activeScene, null);
    manager.resume();
    assert.equal(manager._activeScene, active);
    assert.equal(manager.activeScene, 'main');
  }

  assert.equal(log.length, before);
  assert.equal(scene.notificationCount('onEnter'), 1);
});
