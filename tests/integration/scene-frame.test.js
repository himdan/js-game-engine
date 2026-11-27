import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameLoop } from '../../src/engine/GameLoop.js';
import { SceneManager } from '../../src/index.js';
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

function createLoop(onError) {
  return new GameLoop({
    scheduler: new FakeFrameScheduler(),
    time: { tick: (timestamp) => timing(timestamp) },
    renderer: new FakeRenderer(),
    backgroundColor: '#000',
    onError
  });
}

test('only the active scene is notified, and a switch applies to the next frame', () => {
  const log = [];
  const first = new FakeScene('first', { log });
  const second = new FakeScene('second', { log });
  const manager = new SceneManager();
  manager.attach();
  manager.register(first);
  manager.register(second);
  manager.activate('first', timing(0));

  for (let frame = 1; frame <= 3; frame += 1) {
    manager.update(timing(frame));
    manager.render();
  }
  manager.activate('second', timing(3));
  for (let frame = 4; frame <= 5; frame += 1) {
    manager.update(timing(frame));
    manager.render();
  }

  const framed = log.filter(
    (entry) => entry.notification !== 'onEnter' && entry.notification !== 'onExit'
  );
  assert.equal(framed.length, 10);
  assert.deepEqual(framed.map((entry) => entry.scene), [
    'first', 'first', 'first', 'first', 'first', 'first',
    'second', 'second', 'second', 'second'
  ]);
  assert.deepEqual(framed.map((entry) => entry.notification), [
    'onUpdate', 'onRender', 'onUpdate', 'onRender', 'onUpdate', 'onRender',
    'onUpdate', 'onRender', 'onUpdate', 'onRender'
  ]);
  assert.equal(first.notificationCount('onUpdate'), 3);
  assert.equal(second.notificationCount('onUpdate'), 2);
});

test('GameLoop hands off once per frame around the existing hooks', () => {
  const order = [];
  const log = [];
  const loop = createLoop((error) => {
    throw error;
  });
  const manager = new SceneManager();
  manager.attach();
  manager.register(new FakeScene('play', { log }));
  manager.activate('play', timing(0));
  loop.setScenes(manager);
  loop.setHooks(
    () => order.push('update-hook'),
    () => order.push('render-hook')
  );

  loop.start();
  loop._scheduler.flush(1);

  assert.deepEqual(order, ['update-hook', 'render-hook']);
  assert.deepEqual(log.map((entry) => entry.notification), ['onEnter', 'onUpdate', 'onRender']);
  assert.equal(loop._renderer.beginFrameCalls.length, 1);
  assert.equal(loop._renderer.endFrameCalls, 1);
  assert.equal(loop.isScheduled, true);

  loop.stop();
});

test('an engine loop without scenes keeps feature 001 hook order', () => {
  const log = [];
  const loop = createLoop((error) => {
    throw error;
  });
  loop.setHooks(() => log.push('update'), () => log.push('render'));

  loop.start();
  loop._scheduler.flush(1);

  assert.deepEqual(log, ['update', 'render']);
  assert.equal(loop._renderer.beginFrameCalls.length, 1);
  loop.stop();
});
