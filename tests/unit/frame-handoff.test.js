import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SceneError, SceneManager } from '../../src/index.js';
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

test('one frame delivers update before render with the same timing object', () => {
  const log = [];
  const scene = new FakeScene('main', { log });
  const manager = managerWith(scene);
  manager.activate('main', timing(0));
  const record = timing(1);

  manager.update(record);
  manager.render();

  assert.deepEqual(log.map((entry) => entry.notification), ['onEnter', 'onUpdate', 'onRender']);
  assert.deepEqual(log.slice(1).map((entry) => entry.scene), ['main', 'main']);
  assert.equal(log[1].timing, record);
  assert.equal(log[2].timing, record);
  assert.equal(log[1].sequence, 2);
  assert.equal(log[2].sequence, 3);
});

test('repeated frame numbers deliver no duplicate update or render', () => {
  const log = [];
  const manager = managerWith(new FakeScene('main', { log }));
  manager.activate('main', timing(0));
  const record = timing(7);

  manager.update(record);
  manager.update(record);
  manager.render();
  manager.render();

  assert.deepEqual(log.map((entry) => entry.notification), ['onEnter', 'onUpdate', 'onRender']);
});

test('a manager with no active scene produces no frame notifications', () => {
  const log = [];
  const manager = managerWith(
    new FakeScene('a', { log }),
    new FakeScene('b', { log })
  );

  for (let frame = 1; frame <= 5; frame += 1) {
    manager.update(timing(frame));
    manager.render();
  }

  assert.deepEqual(log, []);
  assert.equal(manager.activeScene, null);
});

test('invalid timing rejects with INVALID_TIMING and no notification', () => {
  const log = [];
  const manager = managerWith(new FakeScene('main', { log }));
  manager.activate('main', timing(0));

  for (const record of [undefined, {}, { frameNumber: Number.NaN }, { frameNumber: '1' }]) {
    assert.throws(
      () => manager.update(record),
      (error) =>
        error instanceof SceneError &&
        error.code === 'INVALID_TIMING' &&
        error.phase === 'update' &&
        error.field === 'frameNumber'
    );
  }
  assert.deepEqual(log.map((entry) => entry.notification), ['onEnter']);
});
