import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EngineError,
  ManagerState,
  Scene,
  SceneError,
  SceneManager,
  SceneState,
  SCENE_ERROR_CODES
} from '../../src/index.js';

function timing(frameNumber) {
  return {
    frameNumber,
    deltaTime: 1 / 60,
    timestamp: frameNumber * (1000 / 60),
    elapsedRuntime: frameNumber * (1000 / 60),
    fps: 60
  };
}

function activeManager() {
  const manager = new SceneManager();
  manager.attach();
  manager.register(new Scene('a'));
  manager.register(new Scene('b'));
  manager.activate('a', timing(0));
  return manager;
}

test('SceneError shares the EngineError shape with a frozen code set', () => {
  assert.ok(Object.isFrozen(SCENE_ERROR_CODES));
  assert.equal(Object.keys(SCENE_ERROR_CODES).length, 10);
  const error = new SceneError(SCENE_ERROR_CODES.UNKNOWN_SCENE, 'missing', {
    phase: 'activate',
    field: 'missing',
    details: { message: 'missing' }
  });
  assert.ok(error instanceof EngineError);
  assert.equal(error.name, 'SceneError');
  assert.equal(error.code, 'UNKNOWN_SCENE');
  assert.equal(error.phase, 'activate');
  assert.equal(error.field, 'missing');
  assert.deepEqual(error.details, { message: 'missing' });
});

test('every rejection reports a stable code, phase and offending field', () => {
  const manager = activeManager();
  const invalid = [
    [
      () => new Scene('   '),
      { code: 'INVALID_SCENE_NAME', phase: 'construct', field: '   ' }
    ],
    [
      () => manager.register(new Scene('a')),
      { code: 'DUPLICATE_SCENE_NAME', phase: 'register', field: 'a' }
    ],
    [
      () => manager.activate('missing', timing(1)),
      { code: 'UNKNOWN_SCENE', phase: 'activate', field: 'missing' }
    ],
    [
      () => manager.disposeScene('missing'),
      { code: 'UNKNOWN_SCENE', phase: 'disposeScene', field: 'missing' }
    ],
    [
      () => manager.update({ frameNumber: Number.NaN }),
      { code: 'INVALID_TIMING', phase: 'update', field: 'frameNumber' }
    ]
  ];
  for (const [operation, expected] of invalid) {
    assert.throws(
      operation,
      (error) =>
        error instanceof SceneError &&
        error.code === expected.code &&
        error.phase === expected.phase &&
        error.field === expected.field &&
        error.message.length > 0
    );
  }
  assert.throws(
    () => new SceneManager().suspend(),
    (error) =>
      error.code === 'INVALID_TRANSITION' &&
      error.phase === 'lifecycle' &&
      error.field === 'state' &&
      error.details.from === ManagerState.DETACHED &&
      error.details.to === ManagerState.SUSPENDED
  );
});

test('rejections leave the active scene, registry and transition sequence consistent', () => {
  const manager = activeManager();
  const active = manager._activeScene;
  const names = manager.sceneNames;
  const sequence = manager.diagnostics.lastTransition.sequence;

  assert.throws(() => manager.activate('missing', timing(1)), SceneError);
  assert.throws(() => manager.register(new Scene('a')), SceneError);
  assert.throws(() => manager.update({}), SceneError);

  assert.equal(manager._activeScene, active);
  assert.deepEqual(manager.sceneNames, names);
  assert.equal(manager.diagnostics.lastTransition.sequence, sequence + 1);
  assert.equal(manager.diagnostics.lastTransition.outcome, 'rejected');
  assert.equal(manager.diagnostics.lastTransition.code, 'UNKNOWN_SCENE');
  assert.equal(manager.diagnostics.lastTransition.phase, 'activate');
  assert.equal(manager.diagnostics.lastTransition.field, 'missing');
  assert.equal(active.state, SceneState.ACTIVE);
});

test('disposed scenes and managers reject every mutating operation', () => {
  const disposedScene = new Scene('old');
  disposedScene.dispose();
  assert.equal(disposedScene.state, SceneState.DISPOSED);
  assert.throws(
    () => disposedScene.dispose(),
    (error) => error.code === 'SCENE_DISPOSED' && error.phase === 'dispose' && error.field === 'old'
  );

  const manager = activeManager();
  const scene = manager._activeScene;
  manager.dispose();
  assert.equal(manager.state, ManagerState.DISPOSED);
  assert.equal(scene.state, SceneState.DISPOSED);

  const operations = {
    register: () => manager.register(new Scene('fresh')),
    activate: () => manager.activate('a', timing(1)),
    attach: () => manager.attach(),
    suspend: () => manager.suspend(),
    resume: () => manager.resume(),
    update: () => manager.update(timing(1)),
    render: () => manager.render(),
    disposeScene: () => manager.disposeScene('a'),
    dispose: () => manager.dispose()
  };
  for (const [operation, run] of Object.entries(operations)) {
    assert.throws(
      run,
      (error) =>
        error.code === 'MANAGER_DISPOSED' &&
        error.phase === operation &&
        error.field === operation
    );
  }
  assert.equal(manager.diagnostics.state, ManagerState.DISPOSED);
  assert.deepEqual(manager.diagnostics.sceneNames, []);
  assert.equal(manager.diagnostics.activeScene, null);
});

test('a disposed name and a paused manager reject activation with distinct codes', () => {
  const manager = new SceneManager();
  manager.attach();
  manager.register(new Scene('gone'));
  manager.disposeScene('gone');
  assert.throws(
    () => manager.activate('gone'),
    (error) => error.code === 'SCENE_DISPOSED' && error.field === 'gone'
  );
  assert.equal(manager.diagnostics.lastTransition.code, 'SCENE_DISPOSED');

  manager.register(new Scene('main'));
  manager.activate('main');
  manager.suspend();
  assert.throws(
    () => manager.activate('unknown'),
    (error) => error.code === 'SCENE_PAUSED' && error.phase === 'activate' && error.field === 'unknown'
  );
  assert.equal(manager.diagnostics.lastTransition.code, 'SCENE_PAUSED');
});
