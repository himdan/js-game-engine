import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  Camera,
  CameraError,
  CameraManager,
  CameraState,
  CAMERA_ERROR_CODES
} from '../../src/index.js';

const DEFAULT_STATE = Object.freeze({
  position: Object.freeze({ x: 0, y: 0 }),
  rotation: 0,
  zoom: 1,
  viewport: Object.freeze({ width: 1, height: 1 }),
  bounds: null
});

test('registration exposes immutable identity, aliases and deterministic defaults', () => {
  const manager = new CameraManager();
  const camera = manager.register('e1');

  assert.ok(camera instanceof Camera);
  assert.equal(camera.id, 'e1');
  assert.equal(camera.entityId, 'e1');
  assert.equal(camera.state, CameraState.LIVE);
  assert.equal(manager._owner, undefined);
  assert.equal(camera._owner, manager);
  assert.equal(camera._registrationOrder, 1);
  assert.deepEqual(manager.cameraIds, ['e1']);
  assert.ok(Object.isFrozen(manager.cameraIds));

  const state = manager.getState(camera);
  assert.deepEqual(state, DEFAULT_STATE);
  assert.deepEqual(Object.keys(state), ['position', 'rotation', 'zoom', 'viewport', 'bounds']);
  assert.ok(Object.isFrozen(state));
  assert.ok(Object.isFrozen(state.position));
  assert.ok(Object.isFrozen(state.viewport));
  const repeatedState = manager.getState('e1');
  assert.deepEqual(repeatedState, DEFAULT_STATE);
  assert.notStrictEqual(repeatedState.position, state.position);

  assert.equal(manager.hasCamera('e1'), true);
  assert.equal(manager.hasCamera(camera), true);
  assert.equal(manager.hasCamera('missing'), false);
  assert.equal(manager.hasCamera(42), false);
  assert.equal(manager.getActive(), camera);

  assert.throws(() => {
    camera.id = 'changed';
  }, TypeError);
  assert.throws(() => {
    camera.entityId = 'changed';
  }, TypeError);
});

test('setters replace only their own field and earlier state snapshots stay frozen', () => {
  const manager = new CameraManager();
  const first = manager.register('e1');
  manager.register('e2');

  assert.equal(manager.setPosition(first, 3, 4), manager);
  assert.equal(manager.setRotation('e1', Math.PI / 2), manager);
  assert.equal(manager.setZoom('e1', 2), manager);
  assert.equal(manager.setViewport('e1', 800, 600), manager);

  const firstState = manager.getState('e1');
  assert.deepEqual(firstState, {
    position: { x: 3, y: 4 },
    rotation: Math.PI / 2,
    zoom: 2,
    viewport: { width: 800, height: 600 },
    bounds: null
  });
  assert.ok(Object.isFrozen(firstState));
  assert.ok(Object.isFrozen(firstState.position));
  assert.ok(Object.isFrozen(firstState.viewport));
  assert.deepEqual(manager.getState('e2'), DEFAULT_STATE);

  manager.setPosition('e1', 5, 6);
  assert.deepEqual(firstState.position, { x: 3, y: 4 });
  assert.deepEqual(manager.getState('e1').position, { x: 5, y: 6 });

  manager.setRotation('e1', 0);
  assert.equal(manager.getState('e1').rotation, 0);
  assert.deepEqual(manager.getState('e1').position, { x: 5, y: 6 });
  assert.equal(manager.getState('e1').zoom, 2);

  manager.setZoom('e1', 3);
  assert.equal(manager.getState('e1').zoom, 3);
  assert.deepEqual(manager.getState('e1').viewport, { width: 800, height: 600 });

  manager.setViewport('e1', 640, 480);
  assert.deepEqual(manager.getState('e1'), {
    position: { x: 5, y: 6 },
    rotation: 0,
    zoom: 3,
    viewport: { width: 640, height: 480 },
    bounds: null
  });
  assert.deepEqual(manager.getState(), manager.getState('e1'));
});

test('first registration auto-activates and later explicit selection is deterministic', () => {
  const manager = new CameraManager();
  const first = manager.register('e1');
  const second = manager.register('e2');

  assert.equal(manager.getActive(), first);
  assert.equal(manager.setActive(second), manager);
  assert.equal(manager.getActive(), second);
  assert.deepEqual(manager.cameraIds, ['e1', 'e2']);

  assert.equal(manager.clearActive(), manager);
  assert.equal(manager.getActive(), null);
  assert.throws(
    () => manager.getState(),
    (error) =>
      error instanceof CameraError &&
      error.code === CAMERA_ERROR_CODES.NO_ACTIVE_CAMERA &&
      error.phase === 'getState' &&
      error.field === 'target'
  );
  assert.deepEqual(manager.getState(first), {
    position: { x: 0, y: 0 },
    rotation: 0,
    zoom: 1,
    viewport: { width: 1, height: 1 },
    bounds: null
  });
});

test('duplicate, unknown, destroyed, foreign and malformed targets reject atomically', () => {
  const manager = new CameraManager();
  const first = manager.register('e1');
  manager.register('e2');
  const foreignManager = new CameraManager();
  const foreign = foreignManager.register('x1');

  assert.throws(
    () => manager.register('e1'),
    (error) =>
      error instanceof CameraError &&
      error.code === CAMERA_ERROR_CODES.DUPLICATE_CAMERA &&
      error.phase === 'register' &&
      error.field === 'target' &&
      error.details.cameraId === 'e1'
  );

  assert.throws(
    () => manager.getState('missing'),
    (error) =>
      error.code === CAMERA_ERROR_CODES.UNKNOWN_CAMERA &&
      error.phase === 'getState' &&
      error.field === 'target'
  );
  assert.throws(
    () => manager.setPosition(null, 1, 2),
    (error) =>
      error.code === CAMERA_ERROR_CODES.INVALID_ENTITY &&
      error.phase === 'setPosition' &&
      error.field === 'target'
  );
  assert.throws(
    () => manager.setPosition(42, 1, 2),
    (error) => error.code === CAMERA_ERROR_CODES.INVALID_ENTITY
  );
  assert.throws(
    () => manager.setRotation(foreign, 1),
    (error) =>
      error.code === CAMERA_ERROR_CODES.FOREIGN_CAMERA &&
      error.phase === 'setRotation' &&
      error.field === 'target'
  );
  assert.throws(
    () => manager.setZoom({ id: 'x1', _owner: foreignManager }, 2),
    (error) => error.code === CAMERA_ERROR_CODES.FOREIGN_CAMERA
  );

  manager.onEntityDestroyed('e2');
  assert.equal(first.state, CameraState.LIVE);
  assert.deepEqual(manager.cameraIds, ['e1']);
  assert.throws(
    () => manager.setViewport('e2', 10, 10),
    (error) =>
      error.code === CAMERA_ERROR_CODES.CAMERA_DESTROYED &&
      error.phase === 'setViewport' &&
      error.field === 'target'
  );
  assert.throws(
    () => manager.register('e2'),
    (error) => error.code === CAMERA_ERROR_CODES.DUPLICATE_CAMERA
  );
  assert.equal(manager.hasCamera('e2'), false);
  assert.equal(manager.hasCamera(foreign), false);
  assert.deepEqual(manager.getState(first), DEFAULT_STATE);
});

test('separate managers keep registries, active selection and values isolated', () => {
  const firstManager = new CameraManager();
  const secondManager = new CameraManager();
  const first = firstManager.register('e1');
  const second = secondManager.register('e1');

  firstManager.setPosition(first, 10, 20);
  firstManager.setZoom(first, 4);

  assert.deepEqual(secondManager.getState(second), DEFAULT_STATE);
  assert.equal(secondManager.getActive(), second);
  assert.deepEqual(firstManager.cameraIds, ['e1']);
  assert.deepEqual(secondManager.cameraIds, ['e1']);
  assert.equal(secondManager.hasCamera(first), false);
});
