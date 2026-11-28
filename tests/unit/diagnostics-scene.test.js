import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ManagerState,
  Scene,
  SceneDiagnostics,
  SceneManager,
  SceneState
} from '../../src/index.js';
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

test('diagnostics are deeply frozen and expose only the contract fields', () => {
  const input = {
    state: ManagerState.ACTIVE,
    sceneNames: ['a', 'b'],
    activeScene: 'a',
    lastTransition: {
      sequence: 1,
      from: null,
      to: 'a',
      order: [{ notification: 'onEnter', scene: 'a' }],
      outcome: 'success',
      code: null,
      phase: null,
      field: null,
      restored: null
    },
    lastNotificationFailure: {
      code: 'NOTIFICATION_FAILED',
      message: 'boom',
      phase: 'update',
      field: 'a',
      notification: 'onUpdate',
      frameNumber: 4
    }
  };
  const snapshot = SceneDiagnostics.snapshot(input);

  assert.deepEqual(Object.keys(snapshot), [
    'state',
    'sceneNames',
    'activeScene',
    'lastTransition',
    'lastNotificationFailure'
  ]);
  assert.ok(Object.isFrozen(snapshot));
  assert.ok(Object.isFrozen(snapshot.sceneNames));
  assert.ok(Object.isFrozen(snapshot.lastTransition));
  assert.ok(Object.isFrozen(snapshot.lastTransition.order));
  assert.ok(Object.isFrozen(snapshot.lastTransition.order[0]));
  assert.ok(Object.isFrozen(snapshot.lastNotificationFailure));
  assert.deepEqual(snapshot.sceneNames, ['a', 'b']);
  assert.deepEqual(Object.keys(snapshot.lastTransition), [
    'sequence', 'from', 'to', 'order', 'outcome', 'code', 'phase', 'field', 'restored'
  ]);
  assert.deepEqual(Object.keys(snapshot.lastNotificationFailure), [
    'code', 'message', 'phase', 'field', 'notification', 'frameNumber'
  ]);
  assert.notEqual(snapshot.sceneNames, input.sceneNames);
  assert.notEqual(snapshot.lastTransition, input.lastTransition);
});

test('reading diagnostics is observational and caching follows observable changes', () => {
  const log = [];
  const scene = new FakeScene('main', { log });
  const manager = new SceneManager();
  manager.register(scene);
  const detached = manager.diagnostics;
  assert.equal(detached.state, ManagerState.DETACHED);
  assert.equal(detached.activeScene, null);
  assert.equal(manager.diagnostics, detached);

  manager.attach();
  const attached = manager.diagnostics;
  assert.equal(attached.state, ManagerState.ACTIVE);
  assert.equal(manager.diagnostics, attached);
  manager.activate('main', timing(0));
  const entered = manager.diagnostics;
  assert.equal(entered.activeScene, 'main');
  assert.equal(log.length, 1);

  const frameBefore = manager._frameNumber;
  for (let index = 0; index < 5; index += 1) {
    assert.equal(manager.diagnostics, entered);
  }
  assert.equal(manager._frameNumber, frameBefore);
  assert.equal(log.length, 1);

  manager.update(timing(1));
  manager.render();
  assert.equal(manager.diagnostics, entered);
  assert.equal(scene.notificationCount('onUpdate'), 1);
  assert.equal(scene.notificationCount('onRender'), 1);

  manager.suspend();
  assert.equal(manager.diagnostics.activeScene, null);
  assert.equal(manager.diagnostics.sceneNames, manager.diagnostics.sceneNames);
  assert.deepEqual(manager.diagnostics.sceneNames, ['main']);
  assert.equal(log.length, 3);
});

test('diagnostics retain transitions, failures and tombstone names after disposal', () => {
  const log = [];
  const first = new FakeScene('first', { log });
  const second = new FakeScene('second', { log });
  const manager = new SceneManager();
  manager.attach();
  manager.register(first);
  manager.register(second);
  manager.activate('first', timing(0));
  first.failOn('onUpdate', new Error('boom'));
  manager.update(timing(1));
  manager.render();
  manager.disposeScene('second');

  const beforeDisposal = manager.diagnostics;
  assert.deepEqual(beforeDisposal.sceneNames, ['first', 'second']);
  assert.equal(second.state, SceneState.DISPOSED);
  assert.equal(beforeDisposal.lastNotificationFailure.phase, 'update');

  manager.dispose();
  const disposed = manager.diagnostics;
  assert.equal(disposed.state, ManagerState.DISPOSED);
  assert.deepEqual(disposed.sceneNames, []);
  assert.equal(disposed.activeScene, null);
  assert.deepEqual(disposed.lastTransition, beforeDisposal.lastTransition);
  assert.deepEqual(disposed.lastNotificationFailure, beforeDisposal.lastNotificationFailure);
  assert.ok(Object.isFrozen(disposed));
});

test('a plain Scene can be registered without adding scene fields to diagnostics', () => {
  const manager = new SceneManager();
  manager.register(new Scene('plain'));
  const snapshot = manager.diagnostics;
  assert.deepEqual(Object.keys(snapshot), [
    'state',
    'sceneNames',
    'activeScene',
    'lastTransition',
    'lastNotificationFailure'
  ]);
  assert.deepEqual(snapshot.sceneNames, ['plain']);
  assert.equal(snapshot.lastTransition, null);
  assert.equal(snapshot.lastNotificationFailure, null);
});
