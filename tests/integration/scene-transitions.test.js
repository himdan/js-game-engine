import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SceneManager, SceneState } from '../../src/index.js';
import { FakeScene } from '../fakes/FakeScene.js';

const timing = Object.freeze({
  frameNumber: 1,
  deltaTime: 1 / 60,
  timestamp: 16.67,
  elapsedRuntime: 16.67,
  fps: 60
});

test('switches keep exactly one scene active with exit before enter', () => {
  const log = [];
  const first = new FakeScene('first', { log });
  const second = new FakeScene('second', { log });
  const manager = new SceneManager();
  manager.attach();
  manager.register(first);
  manager.register(second);

  assert.equal(manager.activeScene, null);
  manager.activate('first', timing);
  assert.deepEqual(log.map((entry) => `${entry.notification}:${entry.scene}`), ['onEnter:first']);
  assert.equal(manager.activeScene, 'first');

  manager.activate('second', timing);
  assert.deepEqual(log.map((entry) => `${entry.notification}:${entry.scene}`), [
    'onEnter:first',
    'onExit:first',
    'onEnter:second'
  ]);
  assert.equal(first.state, SceneState.SUSPENDED);
  assert.equal(second.state, SceneState.ACTIVE);
  assert.equal(manager.activeScene, 'second');
  assert.equal(
    [first, second].filter((scene) => scene.state === SceneState.ACTIVE).length,
    1
  );
});

test('registration during an active scene leaves the active identity unchanged', () => {
  const log = [];
  const manager = new SceneManager();
  manager.attach();
  manager.register(new FakeScene('title', { log }));
  manager.activate('title', timing);
  const before = manager.diagnostics.lastTransition;

  manager.register(new FakeScene('play', { log }));

  assert.equal(manager.activeScene, 'title');
  assert.deepEqual(manager.diagnostics.lastTransition, before);
  assert.equal(log.length, 1);
});

test('1,000 switches preserve ordering and one active scene at every step', () => {
  const log = [];
  const manager = new SceneManager();
  manager.attach();
  for (let index = 0; index < 10; index += 1) {
    manager.register(new FakeScene(`scene-${index}`, { log }));
  }
  manager.activate('scene-0', timing);

  for (let index = 1; index <= 1000; index += 1) {
    const from = `scene-${(index - 1) % 10}`;
    const to = `scene-${index % 10}`;
    manager.activate(to, timing);
    const transition = manager.diagnostics.lastTransition;
    assert.equal(transition.from, from);
    assert.equal(transition.to, to);
    assert.deepEqual(transition.order, [
      { notification: 'onExit', scene: from },
      { notification: 'onEnter', scene: to }
    ]);
    assert.equal(manager.activeScene, to);
  }

  assert.equal(log.length, 2001);
  assert.equal(
    manager.sceneNames.filter((name) => {
      const scene = [...manager._registry.values()].find((entry) => entry.name === name);
      return scene.state === SceneState.ACTIVE;
    }).length,
    1
  );
});
