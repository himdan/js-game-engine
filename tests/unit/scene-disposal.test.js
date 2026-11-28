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

function managerWith(...scenes) {
  const manager = new SceneManager();
  manager.attach();
  for (const scene of scenes) {
    manager.register(scene);
  }
  return manager;
}

test('disposing an inactive scene preserves siblings and a name tombstone', () => {
  const log = [];
  const active = new FakeScene('active', { log });
  const inactive = new FakeScene('inactive', { log });
  const manager = managerWith(active, inactive);
  manager.activate('active', timing(0));

  assert.equal(manager.disposeScene('inactive'), manager);
  assert.equal(inactive.state, SceneState.DISPOSED);
  assert.equal(inactive.disposeCalls, 1);
  assert.equal(inactive.notificationCount('onDispose'), 1);
  assert.equal(inactive.owner, manager);
  assert.deepEqual(manager.sceneNames, ['active', 'inactive']);
  assert.equal(manager.activeScene, 'active');
  assert.equal(active.state, SceneState.ACTIVE);
  assert.equal(active.disposeCalls, 0);

  manager.update(timing(1));
  manager.render();
  assert.equal(active.notificationCount('onUpdate'), 1);
  assert.equal(active.notificationCount('onRender'), 1);
  assert.equal(inactive.notificationCount('onUpdate'), 0);
  assert.equal(inactive.notificationCount('onRender'), 0);

  assert.throws(
    () => manager.activate('inactive', timing(2)),
    (error) =>
      error instanceof SceneError &&
      error.code === 'SCENE_DISPOSED' &&
      error.phase === 'activate' &&
      error.field === 'inactive'
  );
  assert.throws(
    () => manager.disposeScene('inactive'),
    (error) => error.code === 'SCENE_DISPOSED' && error.field === 'inactive'
  );
  assert.equal(inactive.disposeCalls, 1);
});

test('disposing the active scene clears identity and later frames deliver nothing', () => {
  const log = [];
  const active = new FakeScene('active', { log });
  const sibling = new FakeScene('sibling', { log });
  const manager = managerWith(active, sibling);
  manager.activate('active', timing(0));
  const before = log.length;

  assert.equal(active.dispose(), active);
  assert.equal(active.state, SceneState.DISPOSED);
  assert.equal(active.disposeCalls, 1);
  assert.equal(manager.activeScene, null);
  assert.equal(manager._activeScene, null);
  assert.equal(sibling.state, SceneState.REGISTERED);
  assert.equal(log.length, before + 1);
  assert.deepEqual(log[log.length - 1].notification, 'onDispose');

  manager.update(timing(1));
  manager.render();
  assert.equal(active.notificationCount('onUpdate'), 0);
  assert.equal(active.notificationCount('onRender'), 0);
  assert.equal(sibling.notificationCount('onUpdate'), 0);

  assert.equal(manager.activate('sibling', timing(2)), manager);
  assert.equal(manager.activeScene, 'sibling');
  manager.update(timing(3));
  manager.render();
  assert.equal(sibling.notificationCount('onUpdate'), 1);
  assert.equal(sibling.notificationCount('onRender'), 1);
});

test('onDispose is invoked at most once across both disposal paths', () => {
  const log = [];
  const first = new FakeScene('first', { log });
  const second = new FakeScene('second', { log });
  const manager = managerWith(first, second);
  manager.activate('first', timing(0));

  assert.equal(first.dispose(), first);
  assert.equal(first.disposeCalls, 1);
  assert.equal(manager.dispose(), manager);
  assert.equal(first.disposeCalls, 1);
  assert.equal(second.disposeCalls, 1);
  assert.equal(first.notificationCount('onDispose'), 1);
  assert.equal(second.notificationCount('onDispose'), 1);
  assert.equal(manager.state, ManagerState.DISPOSED);
  assert.equal(first.state, SceneState.DISPOSED);
  assert.equal(second.state, SceneState.DISPOSED);
  assert.throws(
    () => first.dispose(),
    (error) => error.code === 'SCENE_DISPOSED' && error.field === 'first'
  );
});

test('manager disposal disposes all registered scenes exactly once and is terminal', () => {
  const log = [];
  const scenes = [
    new FakeScene('a', { log }),
    new FakeScene('b', { log }),
    new FakeScene('c', { log })
  ];
  const manager = managerWith(...scenes);
  manager.activate('b', timing(0));

  assert.equal(manager.dispose(), manager);
  assert.equal(manager.state, ManagerState.DISPOSED);
  assert.equal(manager.activeScene, null);
  assert.equal(manager._activeScene, null);
  assert.deepEqual(manager.sceneNames, []);
  assert.equal(manager._registry.size, 0);
  for (const scene of scenes) {
    assert.equal(scene.state, SceneState.DISPOSED);
    assert.equal(scene.disposeCalls, 1);
    assert.equal(scene.notificationCount('onDispose'), 1);
  }
  assert.equal(log.filter((entry) => entry.notification === 'onDispose').length, 3);

  for (const operation of [
    () => manager.register(new FakeScene('new')),
    () => manager.activate('a', timing(1)),
    () => manager.attach(),
    () => manager.suspend(),
    () => manager.resume(),
    () => manager.update(timing(1)),
    () => manager.render(),
    () => manager.disposeScene('a'),
    () => manager.dispose()
  ]) {
    assert.throws(
      operation,
      (error) => error.code === 'MANAGER_DISPOSED' && error.phase !== undefined
    );
  }
});

test('a fresh manager after disposal has an empty registry and no active scene', () => {
  const first = new SceneManager();
  first.attach();
  first.register(new FakeScene('old'));
  first.activate('old', timing(0));
  first.dispose();

  const fresh = new SceneManager();
  assert.equal(fresh.state, ManagerState.DETACHED);
  assert.deepEqual(fresh.sceneNames, []);
  assert.equal(fresh.activeScene, null);
  assert.equal(fresh._activeScene, null);
  assert.equal(fresh._registry.size, 0);
  assert.equal(fresh.diagnostics.state, ManagerState.DETACHED);
  assert.deepEqual(fresh.diagnostics.sceneNames, []);
  assert.equal(fresh.diagnostics.lastTransition, null);
  assert.equal(fresh.diagnostics.lastNotificationFailure, null);
});
