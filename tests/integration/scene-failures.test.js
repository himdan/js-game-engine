import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameLoop } from '../../src/engine/GameLoop.js';
import { ERROR_CODES, ManagerState, SceneError, SceneManager, SceneState } from '../../src/index.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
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

test('a failed entry rolls back atomically without a compensating entry', () => {
  const log = [];
  const first = new FakeScene('first', { log });
  const second = new FakeScene('second', { log });
  const manager = managerWith(first, second);
  manager.activate('first', timing(0));
  second.failOn('onEnter', new Error('enter boom'));

  assert.throws(
    () => manager.activate('second', timing(1)),
    (error) =>
      error instanceof SceneError &&
      error.code === 'NOTIFICATION_FAILED' &&
      error.phase === 'enter' &&
      error.field === 'second' &&
      error.details.notification === 'onEnter' &&
      error.details.message === 'enter boom'
  );

  assert.equal(manager.activeScene, 'first');
  assert.equal(first.state, SceneState.ACTIVE);
  assert.equal(second.state, SceneState.REGISTERED);
  assert.equal(first.notificationCount('onEnter'), 1);
  assert.equal(second.notificationCount('onEnter'), 1);
  const transition = manager.diagnostics.lastTransition;
  assert.equal(transition.outcome, 'rejected');
  assert.equal(transition.code, 'NOTIFICATION_FAILED');
  assert.equal(transition.phase, 'enter');
  assert.equal(transition.field, 'second');
  assert.equal(transition.restored, 'first');
  assert.deepEqual(transition.order, [
    { notification: 'onExit', scene: 'first' },
    { notification: 'onEnter', scene: 'second' }
  ]);

  second.clearFailures();
  manager.activate('second', timing(2));
  assert.equal(manager.activeScene, 'second');
  assert.equal(first.state, SceneState.SUSPENDED);
  assert.equal(second.state, SceneState.ACTIVE);
});

test('a failed exit leaves the outgoing scene active and the incoming scene unchanged', () => {
  const log = [];
  const first = new FakeScene('first', { log });
  const second = new FakeScene('second', { log });
  const manager = managerWith(first, second);
  manager.activate('first', timing(0));
  first.failOn('onExit', new Error('exit boom'));

  assert.throws(
    () => manager.activate('second', timing(1)),
    (error) =>
      error.code === 'NOTIFICATION_FAILED' &&
      error.phase === 'exit' &&
      error.field === 'first' &&
      error.details.notification === 'onExit'
  );
  assert.equal(manager.activeScene, 'first');
  assert.equal(first.state, SceneState.ACTIVE);
  assert.equal(second.state, SceneState.REGISTERED);
  assert.equal(second.notificationCount('onEnter'), 0);
  const transition = manager.diagnostics.lastTransition;
  assert.equal(transition.outcome, 'rejected');
  assert.equal(transition.phase, 'exit');
  assert.equal(transition.restored, null);
  assert.deepEqual(transition.order, [{ notification: 'onExit', scene: 'first' }]);

  first.clearFailures();
  manager.activate('second', timing(2));
  assert.equal(manager.activeScene, 'second');
});

test('update and render failures are contained and only skip the failing frame', () => {
  const log = [];
  const scene = new FakeScene('main', { log });
  const manager = managerWith(scene);
  manager.activate('main', timing(0));
  scene.failOn('onUpdate', new Error('update boom'));

  manager.update(timing(1));
  manager.render();
  assert.equal(scene.notificationCount('onUpdate'), 1);
  assert.equal(scene.notificationCount('onRender'), 0);
  assert.equal(manager.activeScene, 'main');
  assert.equal(scene.state, SceneState.ACTIVE);
  assert.deepEqual(manager.diagnostics.lastNotificationFailure, {
    code: 'NOTIFICATION_FAILED',
    message: 'update boom',
    phase: 'update',
    field: 'main',
    notification: 'onUpdate',
    frameNumber: 1
  });

  manager.update(timing(2));
  manager.render();
  assert.equal(scene.notificationCount('onUpdate'), 2);
  assert.equal(scene.notificationCount('onRender'), 1);

  scene.failOn('onRender', new Error('render boom'));
  manager.update(timing(3));
  manager.render();
  assert.deepEqual(manager.diagnostics.lastNotificationFailure, {
    code: 'NOTIFICATION_FAILED',
    message: 'render boom',
    phase: 'render',
    field: 'main',
    notification: 'onRender',
    frameNumber: 3
  });
  assert.equal(manager.activeScene, 'main');

  manager.update(timing(4));
  manager.render();
  assert.equal(scene.notificationCount('onUpdate'), 4);
  assert.equal(scene.notificationCount('onRender'), 3);
});

test('nested mutating operations from notifications are rejected without state change', () => {
  const log = [];
  const nested = [];
  const nestedErrors = [];
  const first = new FakeScene('first', { log });
  const second = new FakeScene('second', {
    log,
    hooks: {
      onEnter: () => {
        try {
          manager.activate('first');
          nested.push('allowed');
        } catch (error) {
          nested.push(error.code);
        }
      }
    }
  });
  const manager = managerWith(first, second);
  manager.activate('first', timing(0));
  const sequence = manager.diagnostics.lastTransition.sequence;

  manager.activate('second', timing(1));
  assert.deepEqual(nested, ['REENTRANT_NOTIFICATION']);
  assert.equal(manager.diagnostics.lastTransition.sequence, sequence + 1);
  assert.equal(manager.activeScene, 'second');
  assert.equal(first.state, SceneState.SUSPENDED);

  const attempts = [
    () => manager.activate('first'),
    () => manager.disposeScene('first'),
    () => manager.suspend(),
    () => manager.dispose(),
    () => second.dispose()
  ];
  second.setHook('onUpdate', () => {
    for (const attempt of attempts) {
      try {
        attempt();
        nested.push('allowed');
      } catch (error) {
        nested.push(error.code);
        nestedErrors.push(error);
      }
    }
  });
  manager.update(timing(2));

  assert.deepEqual(nested, [
    'REENTRANT_NOTIFICATION',
    'REENTRANT_NOTIFICATION',
    'REENTRANT_NOTIFICATION',
    'REENTRANT_NOTIFICATION',
    'REENTRANT_NOTIFICATION',
    'REENTRANT_NOTIFICATION'
  ]);
  assert.equal(manager.state, ManagerState.ACTIVE);
  assert.equal(manager.activeScene, 'second');
  assert.equal(first.state, SceneState.SUSPENDED);
  assert.equal(second.state, SceneState.ACTIVE);
  assert.equal(second.disposeCalls, 0);
  assert.equal(nestedErrors[4].details.notification, 'onUpdate');
  assert.equal(manager.diagnostics.lastTransition.sequence, sequence + 1);
});

test('a disposal failure is contained and disposal stays terminal', () => {
  const log = [];
  const scene = new FakeScene('only', { log });
  scene.failOn('onDispose', new Error('dispose boom'));
  const manager = managerWith(scene);

  manager.dispose();

  assert.equal(manager.state, ManagerState.DISPOSED);
  assert.equal(scene.state, SceneState.DISPOSED);
  assert.equal(scene.disposeCalls, 1);
  assert.deepEqual(manager.diagnostics.lastNotificationFailure, {
    code: 'NOTIFICATION_FAILED',
    message: 'dispose boom',
    phase: 'dispose',
    field: 'only',
    notification: 'onDispose',
    frameNumber: null
  });
  assert.throws(
    () => manager.activate('only'),
    (error) => error.code === 'MANAGER_DISPOSED'
  );
});

test('engine-owned hook failures still stop the loop with RUNTIME_FAILURE', () => {
  let captured = null;
  const scheduler = new FakeFrameScheduler();
  const manager = managerWith(new FakeScene('main'));
  manager.activate('main', timing(0));
  const loop = new GameLoop({
    scheduler,
    time: { tick: () => timing(1) },
    renderer: new FakeRenderer(),
    backgroundColor: '#000',
    onError: (error) => {
      captured = error;
    }
  });
  loop.setScenes(manager);
  loop.setHooks(
    () => {
      throw new Error('game hook failed');
    },
    () => {}
  );

  loop.start();
  scheduler.flush(1);

  assert.equal(captured.code, ERROR_CODES.RUNTIME_FAILURE);
  assert.equal(captured.phase, 'update');
  assert.equal(loop.isScheduled, false);
  assert.equal(manager.activeScene, 'main');
  assert.equal(manager.diagnostics.lastNotificationFailure, null);
});
