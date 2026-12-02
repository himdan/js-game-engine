import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CameraError, CameraManager, CAMERA_ERROR_CODES } from '../../src/index.js';

const BOUNDS = Object.freeze({ minX: 0, minY: 0, maxX: 100, maxY: 100 });

test('viewport resize leaves position, rotation, zoom and active selection unchanged', () => {
  const manager = new CameraManager();
  const camera = manager.register('camera');
  manager.setPosition(camera, 12, 34);
  manager.setRotation(camera, 0.4);
  manager.setZoom(camera, 2);

  assert.equal(manager.setViewport(camera, 320, 240), manager);
  assert.deepEqual(manager.getState(camera), {
    position: { x: 12, y: 34 },
    rotation: 0.4,
    zoom: 2,
    viewport: { width: 320, height: 240 },
    bounds: null
  });
  assert.equal(manager.getActive(), camera);
});

test('position, zoom and viewport changes clamp the stored center to bounds', () => {
  const manager = new CameraManager();
  manager.register('camera');
  manager.setViewport('camera', 20, 20);

  manager.setBounds('camera', BOUNDS);
  assert.deepEqual(manager.getState('camera').bounds, BOUNDS);
  assert.ok(Object.isFrozen(manager.getState('camera').bounds));

  manager.setPosition('camera', -50, 50);
  assert.deepEqual(manager.getState('camera').position, { x: 10, y: 50 });

  manager.setPosition('camera', 200, 200);
  assert.deepEqual(manager.getState('camera').position, { x: 90, y: 90 });

  manager.setZoom('camera', 0.1);
  assert.deepEqual(manager.getState('camera').position, { x: 50, y: 50 });

  manager.setZoom('camera', 1);
  manager.setViewport('camera', 400, 400);
  assert.deepEqual(manager.getState('camera').position, { x: 50, y: 50 });
});

test('oversized viewports center within bounds and rotation never moves the center', () => {
  const manager = new CameraManager();
  manager.register('camera');
  manager.setBounds('camera', { minX: -20, minY: 10, maxX: 80, maxY: 110 });
  manager.setViewport('camera', 400, 200);

  assert.deepEqual(manager.getState('camera').position, { x: 30, y: 60 });
  assert.deepEqual(manager.worldToScreen({ x: 30, y: 60 }, 'camera'), { x: 200, y: 100 });

  manager.setPosition('camera', 100, 100);
  assert.deepEqual(manager.getState('camera').position, { x: 30, y: 60 });
  manager.setRotation('camera', Math.PI / 2);
  assert.deepEqual(manager.getState('camera').position, { x: 30, y: 60 });
  assert.equal(manager.getState('camera').rotation, Math.PI / 2);
});

test('clearing bounds preserves the stored position and removes clamping', () => {
  const manager = new CameraManager();
  manager.register('camera');
  manager.setViewport('camera', 20, 20);
  manager.setBounds('camera', BOUNDS);
  manager.setPosition('camera', -50, 200);
  assert.deepEqual(manager.getState('camera').position, { x: 10, y: 90 });

  manager.clearBounds('camera');
  assert.equal(manager.getState('camera').bounds, null);
  assert.deepEqual(manager.getState('camera').position, { x: 10, y: 90 });

  manager.setPosition('camera', -10, -20);
  assert.deepEqual(manager.getState('camera').position, { x: -10, y: -20 });
  assert.deepEqual(manager.worldToScreen({ x: -10, y: -20 }, 'camera'), { x: 10, y: 10 });

  manager.setBounds('camera', BOUNDS);
  manager.setBounds('camera', null);
  assert.equal(manager.getState('camera').bounds, null);
});

test('invalid bounds report the exact field and leave camera state unchanged', () => {
  const manager = new CameraManager();
  manager.register('camera');
  manager.setPosition('camera', 3, 4);
  manager.setBounds('camera', BOUNDS);
  const before = manager.getState('camera');

  const invalid = [
    [{ minX: NaN, minY: 0, maxX: 10, maxY: 10 }, 'minX'],
    [{ minX: 0, maxX: 10, maxY: 10 }, 'minY'],
    [{ minX: 0, minY: 0, maxX: 0, maxY: 10 }, 'maxX'],
    [{ minX: 0, minY: 0, maxX: 10, maxY: Infinity }, 'maxY'],
    [42, 'minX']
  ];

  for (const [value, field] of invalid) {
    assert.throws(
      () => manager.setBounds('camera', value),
      (error) =>
        error instanceof CameraError &&
        error.code === CAMERA_ERROR_CODES.INVALID_BOUNDS &&
        error.phase === 'setBounds' &&
        error.field === field
    );
    assert.deepEqual(manager.getState('camera'), before);
    assert.deepEqual(manager.cameraIds, ['camera']);
  }
});
