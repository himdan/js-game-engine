import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CameraManager, CameraManagerState } from '../../src/index.js';

test('diagnostics are deeply frozen, ordered and cached until an observable change', () => {
  const manager = new CameraManager();
  manager.register('e1');
  manager.register('e2');
  manager.setActive('e2');
  assert.throws(() => manager.setZoom('e2', 0));

  const diagnostics = manager.diagnostics;
  assert.deepEqual(Object.keys(diagnostics), [
    'state',
    'cameraCount',
    'cameraIds',
    'activeCameraId',
    'lastOperation',
    'lastFailure'
  ]);
  assert.equal(diagnostics.state, CameraManagerState.DETACHED);
  assert.equal(diagnostics.cameraCount, 2);
  assert.deepEqual(diagnostics.cameraIds, ['e1', 'e2']);
  assert.equal(diagnostics.activeCameraId, 'e2');
  assert.ok(Object.isFrozen(diagnostics));
  assert.ok(Object.isFrozen(diagnostics.cameraIds));
  assert.ok(Object.isFrozen(diagnostics.lastOperation));
  assert.ok(Object.isFrozen(diagnostics.lastFailure));

  assert.deepEqual(Object.keys(diagnostics.lastOperation), [
    'sequence',
    'operation',
    'cameraId',
    'outcome',
    'code',
    'phase',
    'field'
  ]);
  assert.deepEqual(Object.keys(diagnostics.lastFailure), [
    'code',
    'message',
    'phase',
    'field',
    'cameraId'
  ]);

  const sequence = diagnostics.lastOperation.sequence;
  manager.cameraIds;
  manager.hasCamera('e1');
  manager.getActive();
  manager.getState('e1');
  manager.diagnostics;
  assert.equal(manager.diagnostics, diagnostics);
  assert.equal(manager.diagnostics.lastOperation.sequence, sequence);

  manager.setPosition('e1', 7, 8);
  const updated = manager.diagnostics;
  assert.notStrictEqual(updated, diagnostics);
  assert.equal(updated.lastOperation.sequence, sequence + 1);
  assert.equal(updated.lastOperation.operation, 'setPosition');
  assert.deepEqual(updated.lastFailure, diagnostics.lastFailure);
});

test('disposal diagnostics retain the latest records with zero live cameras', () => {
  const manager = new CameraManager();
  manager.register('e1');
  assert.throws(() => manager.setViewport('e1', -1, 1));
  const failure = manager.diagnostics.lastFailure;
  manager.dispose();

  const diagnostics = manager.diagnostics;
  assert.equal(diagnostics.state, CameraManagerState.DISPOSED);
  assert.equal(diagnostics.cameraCount, 0);
  assert.deepEqual(diagnostics.cameraIds, []);
  assert.equal(diagnostics.activeCameraId, null);
  assert.equal(diagnostics.lastOperation.operation, 'dispose');
  assert.deepEqual(diagnostics.lastFailure, failure);
  assert.ok(Object.isFrozen(diagnostics));
});
