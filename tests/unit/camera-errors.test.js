import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CameraError,
  CameraManager,
  CAMERA_ERROR_CODES
} from '../../src/index.js';

const EXPECTED_CODES = [
  'INVALID_ENTITY',
  'UNKNOWN_CAMERA',
  'DUPLICATE_CAMERA',
  'FOREIGN_CAMERA',
  'CAMERA_DESTROYED',
  'INVALID_POSITION',
  'INVALID_ROTATION',
  'INVALID_ZOOM',
  'INVALID_VIEWPORT',
  'INVALID_BOUNDS',
  'INVALID_POINT',
  'NO_ACTIVE_CAMERA',
  'MANAGER_DISPOSED',
  'INVALID_TRANSITION'
];

function expectCameraError(operation, code, phase, field) {
  return (error) =>
    error instanceof CameraError &&
    error.code === code &&
    error.phase === phase &&
    error.field === field;
}

test('camera error codes are frozen and complete', () => {
  assert.ok(Object.isFrozen(CAMERA_ERROR_CODES));
  assert.deepEqual(Object.keys(CAMERA_ERROR_CODES), EXPECTED_CODES);
  for (const code of EXPECTED_CODES) {
    assert.equal(CAMERA_ERROR_CODES[code], code);
  }
});

test('value rejections report exact codes and fields without changing state', () => {
  const manager = new CameraManager();
  manager.register('camera');
  const before = manager.getState('camera');

  const invalidOperations = [
    [() => manager.setPosition('camera', NaN, 1), 'setPosition', 'INVALID_POSITION', 'x'],
    [() => manager.setPosition('camera', 1, Infinity), 'setPosition', 'INVALID_POSITION', 'y'],
    [() => manager.setRotation('camera', '1'), 'setRotation', 'INVALID_ROTATION', 'rotation'],
    [() => manager.setZoom('camera', -2), 'setZoom', 'INVALID_ZOOM', 'zoom'],
    [() => manager.setViewport('camera', 0, 10), 'setViewport', 'INVALID_VIEWPORT', 'width'],
    [() => manager.setViewport('camera', 10, NaN), 'setViewport', 'INVALID_VIEWPORT', 'height']
  ];

  for (const [operation, phase, code, field] of invalidOperations) {
    assert.throws(operation, expectCameraError(operation, code, phase, field));
    assert.deepEqual(manager.getState('camera'), before);
  }

  assert.throws(
    () => manager.setBounds('camera', { minX: 5, minY: 0, maxX: 1, maxY: 10 }),
    expectCameraError('setBounds', 'INVALID_BOUNDS', 'setBounds', 'maxX')
  );
  assert.deepEqual(manager.getState('camera'), before);
  assert.deepEqual(manager.cameraIds, ['camera']);
});

test('target and point rejections use stable phases, fields and validation priority', () => {
  const manager = new CameraManager();
  manager.register('camera');
  manager.register('doomed');
  const other = new CameraManager();
  const foreign = other.register('foreign');
  const before = manager.getState('camera');

  assert.throws(
    () => manager.getState(''),
    expectCameraError('getState', 'INVALID_ENTITY', 'getState', 'target')
  );
  assert.throws(
    () => manager.getState('missing'),
    expectCameraError('getState', 'UNKNOWN_CAMERA', 'getState', 'target')
  );
  assert.throws(
    () => manager.register('camera'),
    expectCameraError('register', 'DUPLICATE_CAMERA', 'register', 'target')
  );
  assert.throws(
    () => manager.getState(foreign),
    expectCameraError('getState', 'FOREIGN_CAMERA', 'getState', 'target')
  );
  manager.onEntityDestroyed('doomed');
  assert.throws(
    () => manager.getState('doomed'),
    expectCameraError('getState', 'CAMERA_DESTROYED', 'getState', 'target')
  );
  assert.throws(
    () => manager.worldToScreen({ x: NaN, y: 1 }, 'missing'),
    expectCameraError('worldToScreen', 'UNKNOWN_CAMERA', 'worldToScreen', 'target')
  );
  assert.throws(
    () => manager.worldToScreen({ x: NaN, y: 1 }, foreign),
    expectCameraError('worldToScreen', 'FOREIGN_CAMERA', 'worldToScreen', 'target')
  );
  assert.throws(
    () => manager.screenToWorld({ x: 1, y: undefined }, 'camera'),
    expectCameraError('screenToWorld', 'INVALID_POINT', 'screenToWorld', 'y')
  );

  manager.clearActive();
  assert.throws(
    () => manager.screenToWorld({ x: 1, y: 2 }),
    expectCameraError('screenToWorld', 'NO_ACTIVE_CAMERA', 'screenToWorld', 'target')
  );
  assert.deepEqual(manager.getState('camera'), before);
  assert.deepEqual(manager.cameraIds, ['camera']);
});

test('rejections record exact operation and failure fields with no extra mutation', () => {
  const manager = new CameraManager();
  manager.register('camera');
  const sequenceBefore = manager.diagnostics.lastOperation.sequence;

  let captured;
  try {
    manager.setZoom('camera', 0);
  } catch (error) {
    captured = error;
  }

  const diagnostics = manager.diagnostics;
  assert.deepEqual(Object.keys(diagnostics.lastOperation), [
    'sequence',
    'operation',
    'cameraId',
    'outcome',
    'code',
    'phase',
    'field'
  ]);
  assert.equal(diagnostics.lastOperation.sequence, sequenceBefore + 1);
  assert.equal(diagnostics.lastOperation.operation, 'setZoom');
  assert.equal(diagnostics.lastOperation.cameraId, 'camera');
  assert.equal(diagnostics.lastOperation.outcome, 'rejected');
  assert.equal(diagnostics.lastOperation.code, CAMERA_ERROR_CODES.INVALID_ZOOM);
  assert.equal(diagnostics.lastOperation.phase, 'setZoom');
  assert.equal(diagnostics.lastOperation.field, 'zoom');

  assert.deepEqual(Object.keys(diagnostics.lastFailure), [
    'code',
    'message',
    'phase',
    'field',
    'cameraId'
  ]);
  assert.equal(diagnostics.lastFailure.code, CAMERA_ERROR_CODES.INVALID_ZOOM);
  assert.equal(diagnostics.lastFailure.message, captured.message);
  assert.equal(diagnostics.lastFailure.phase, 'setZoom');
  assert.equal(diagnostics.lastFailure.field, 'zoom');
  assert.equal(diagnostics.lastFailure.cameraId, 'camera');
  assert.ok(Object.isFrozen(diagnostics.lastFailure));

  assert.throws(() => {
    captured.field = 'changed';
  }, TypeError);
});

test('successful identity, state and diagnostics reads do not record operations', () => {
  const manager = new CameraManager();
  const camera = manager.register('camera');
  const operation = manager.diagnostics.lastOperation;
  const sequence = operation.sequence;

  manager.cameraIds;
  manager.hasCamera(camera);
  manager.getActive();
  manager.getState('camera');
  manager.diagnostics;
  assert.equal(manager.state, manager.state);

  assert.equal(manager.diagnostics.lastOperation, operation);
  assert.equal(manager.diagnostics.lastOperation.sequence, sequence);
});
