import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ManagerState,
  Scene,
  SceneError,
  SceneManager,
  SceneState
} from '../../src/index.js';

const timing = Object.freeze({
  frameNumber: 1,
  deltaTime: 1 / 60,
  timestamp: 16.67,
  elapsedRuntime: 16.67,
  fps: 60
});

function scene(name, log) {
  return new Scene(name, {
    onEnter: (record, target) => log.push(`enter:${target.name}`) && void record,
    onExit: (record, target) => log.push(`exit:${target.name}`) && void record
  });
}

function managerWith(...scenes) {
  const manager = new SceneManager();
  manager.attach();
  for (const entry of scenes) {
    manager.register(entry);
  }
  return manager;
}

test('registration lists unique trimmed names without activating a scene', () => {
  const manager = new SceneManager();
  const title = new Scene('  title  ');
  assert.equal(manager.register(title), manager);
  assert.deepEqual(manager.sceneNames, ['title']);
  assert.ok(Object.isFrozen(manager.sceneNames));
  assert.equal(title.name, 'title');
  assert.equal(title.state, SceneState.REGISTERED);
  assert.equal(title.owner, manager);
  assert.equal(manager.activeScene, null);
  assert.equal(manager.state, ManagerState.DETACHED);

  assert.throws(
    () => manager.register(new Scene('title')),
    (error) =>
      error instanceof SceneError &&
      error.code === 'DUPLICATE_SCENE_NAME' &&
      error.phase === 'register' &&
      error.field === 'title'
  );
});

test('invalid and disposed scenes are rejected without changing the registry', () => {
  const manager = new SceneManager();
  for (const name of ['', '   ', 42, undefined]) {
    assert.throws(
      () => new Scene(name),
      (error) =>
        error instanceof SceneError &&
        error.code === 'INVALID_SCENE_NAME' &&
        error.phase === 'construct'
    );
  }
  assert.deepEqual(manager.sceneNames, []);

  const disposed = new Scene('old');
  disposed.dispose();
  assert.throws(
    () => manager.register(disposed),
    (error) => error.code === 'SCENE_DISPOSED' && error.field === 'old'
  );
  assert.deepEqual(manager.sceneNames, []);
});

test('first activation enters only the target and records a first transition', () => {
  const log = [];
  const title = scene('title', log);
  const manager = managerWith(title, scene('play', log));
  const heldTiming = [];

  assert.equal(manager.activate('title', timing), manager);
  assert.deepEqual(log, ['enter:title']);
  assert.equal(title.state, SceneState.ACTIVE);
  assert.equal(manager.activeScene, 'title');
  assert.deepEqual(manager.diagnostics.lastTransition, {
    sequence: 1,
    from: null,
    to: 'title',
    order: [{ notification: 'onEnter', scene: 'title' }],
    outcome: 'success',
    code: null,
    phase: null,
    field: null,
    restored: null
  });
  heldTiming.push(manager.diagnostics.lastTransition.order[0]);
  assert.ok(Object.isFrozen(heldTiming[0]));
  assert.equal(title.notifications.onEnter.length, 2);
});

test('a switch exits the outgoing scene before entering the incoming scene', () => {
  const log = [];
  const title = scene('title', log);
  const play = scene('play', log);
  const manager = managerWith(title, play);

  manager.activate('title', timing);
  manager.activate('play', timing);

  assert.deepEqual(log, ['enter:title', 'exit:title', 'enter:play']);
  assert.equal(title.state, SceneState.SUSPENDED);
  assert.equal(play.state, SceneState.ACTIVE);
  assert.equal(manager.activeScene, 'play');
  const transition = manager.diagnostics.lastTransition;
  assert.equal(transition.sequence, 2);
  assert.equal(transition.from, 'title');
  assert.equal(transition.to, 'play');
  assert.deepEqual(transition.order, [
    { notification: 'onExit', scene: 'title' },
    { notification: 'onEnter', scene: 'play' }
  ]);
  assert.equal(transition.outcome, 'success');
});

test('reactivating the active scene and registering while active are no-ops', () => {
  const log = [];
  const title = scene('title', log);
  const play = scene('play', log);
  const manager = managerWith(title, play);
  manager.activate('title', timing);
  const transition = manager.diagnostics.lastTransition;

  assert.equal(manager.activate('title', timing), manager);
  assert.equal(manager.diagnostics.lastTransition, transition);
  const extra = scene('extra', log);
  manager.register(extra);

  assert.deepEqual(log, ['enter:title']);
  assert.equal(manager.activeScene, 'title');
  assert.equal(title.state, SceneState.ACTIVE);
  assert.equal(play.state, SceneState.REGISTERED);
  assert.equal(extra.state, SceneState.REGISTERED);
  assert.deepEqual(manager.diagnostics.lastTransition, transition);
  assert.deepEqual(manager.sceneNames, ['title', 'play', 'extra']);
});

test('unknown activation rejects with a recorded rejection and no state change', () => {
  const log = [];
  const title = scene('title', log);
  const manager = managerWith(title);
  manager.activate('title', timing);
  const active = manager._activeScene;

  assert.throws(
    () => manager.activate('missing', timing),
    (error) =>
      error instanceof SceneError &&
      error.code === 'UNKNOWN_SCENE' &&
      error.phase === 'activate' &&
      error.field === 'missing'
  );

  assert.equal(manager._activeScene, active);
  assert.equal(manager.activeScene, 'title');
  assert.equal(title.state, SceneState.ACTIVE);
  assert.deepEqual(log, ['enter:title']);
  const transition = manager.diagnostics.lastTransition;
  assert.equal(transition.sequence, 2);
  assert.equal(transition.outcome, 'rejected');
  assert.equal(transition.code, 'UNKNOWN_SCENE');
  assert.equal(transition.phase, 'activate');
  assert.equal(transition.field, 'missing');
});
