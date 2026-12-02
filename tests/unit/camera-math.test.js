import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CameraError, CameraManager, CAMERA_ERROR_CODES } from '../../src/index.js';
import { screenToWorld as invertPoint } from '../../src/camera/CameraMath.js';


test('world-to-screen maps the center, scales offsets and counter-rotates the world', () => {
  const manager = new CameraManager();
  manager.register('camera');
  manager.setPosition('camera', 10, 20);
  manager.setRotation('camera', Math.PI / 2);
  manager.setZoom('camera', 2);
  manager.setViewport('camera', 800, 600);

  const center = manager.worldToScreen({ x: 10, y: 20 });
  assert.deepEqual(center, { x: 400, y: 300 });
  assert.ok(Object.isFrozen(center));

  const offset = manager.worldToScreen({ x: 13, y: 24 });
  assert.deepEqual(offset, { x: 408, y: 294 });

  manager.setRotation('camera', 0);
  assert.deepEqual(manager.worldToScreen({ x: 13, y: 24 }), { x: 406, y: 308 });
});

test('projection resolves active or explicit cameras and rejects an empty active selection', () => {
  const manager = new CameraManager();
  const active = manager.register('active');
  const explicit = manager.register('explicit');
  manager.setPosition(active, 0, 0);
  manager.setViewport(active, 100, 100);
  manager.setPosition(explicit, 5, 5);
  manager.setViewport(explicit, 200, 200);

  assert.deepEqual(manager.worldToScreen({ x: 1, y: 2 }), { x: 51, y: 52 });
  assert.deepEqual(manager.worldToScreen({ x: 1, y: 2 }, explicit), { x: 96, y: 97 });
  assert.equal(manager.getActive(), active);

  manager.clearActive();
  assert.throws(
    () => manager.worldToScreen({ x: 1, y: 2 }),
    (error) =>
      error instanceof CameraError &&
      error.code === CAMERA_ERROR_CODES.NO_ACTIVE_CAMERA &&
      error.phase === 'worldToScreen' &&
      error.field === 'target'
  );
  assert.deepEqual(manager.worldToScreen({ x: 1, y: 2 }, 'explicit'), { x: 96, y: 97 });
});

test('repeated projections are equivalent and earlier point snapshots stay frozen', () => {
  const manager = new CameraManager();
  manager.register('camera');
  manager.setPosition('camera', -2, 3);
  manager.setZoom('camera', 1.5);
  manager.setViewport('camera', 640, 480);

  const point = { x: 7, y: -4 };
  const first = manager.worldToScreen(point);
  const second = manager.worldToScreen(point);

  assert.deepEqual(first, second);
  assert.notStrictEqual(first, second);
  assert.ok(Object.isFrozen(first));

  const before = manager.getState('camera');
  const registryBefore = [...manager.cameraIds];
  const activeBefore = manager.getActive();
  manager.setPosition('camera', 99, 99);

  assert.deepEqual(first, second);
  assert.deepEqual(manager.getState('camera'), {
    position: { x: 99, y: 99 },
    rotation: 0,
    zoom: 1.5,
    viewport: { width: 640, height: 480 },
    bounds: null
  });
  assert.notDeepEqual(manager.getState('camera'), before);
  assert.deepEqual(manager.cameraIds, registryBefore);
  assert.equal(manager.getActive(), activeBefore);
});

test('screen-to-world inverts the viewport center back to the camera position', () => {
  const manager = new CameraManager();
  manager.register('camera');
  manager.setPosition('camera', 12, -7);
  manager.setRotation('camera', Math.PI / 3);
  manager.setZoom('camera', 2);
  manager.setViewport('camera', 800, 600);

  const world = manager.screenToWorld({ x: 400, y: 300 });
  assert.ok(Math.abs(world.x - 12) < 1e-9);
  assert.ok(Math.abs(world.y + 7) < 1e-9);
  assert.ok(Object.isFrozen(world));
});

test('1,000 finite points round-trip within 1e-9 per component', () => {
  const manager = new CameraManager();
  manager.register('camera');
  manager.setPosition('camera', -40, 25);
  manager.setRotation('camera', -0.7);
  manager.setZoom('camera', 1.75);
  manager.setViewport('camera', 1024, 768);

  for (let index = 0; index < 1000; index += 1) {
    const point = { x: index * 0.37 - 100, y: Math.sin(index) * 50 };
    const screen = manager.worldToScreen(point, 'camera');
    const world = manager.screenToWorld(screen, 'camera');
    assert.ok(Math.abs(world.x - point.x) < 1e-9, `x mismatch at ${index}`);
    assert.ok(Math.abs(world.y - point.y) < 1e-9, `y mismatch at ${index}`);
  }
});

test('inversion reads are repeatable and earlier world snapshots stay frozen', () => {
  const manager = new CameraManager();
  manager.register('camera');
  manager.setPosition('camera', 3, 8);
  manager.setViewport('camera', 200, 120);

  const screen = manager.worldToScreen({ x: 5, y: 11 });
  const first = manager.screenToWorld(screen);
  const second = manager.screenToWorld(screen);
  assert.deepEqual(first, second);
  assert.notStrictEqual(first, second);
  assert.ok(Object.isFrozen(first));

  manager.setZoom('camera', 4);
  manager.setPosition('camera', 100, 100);
  assert.deepEqual(first, second);
  assert.deepEqual(first, { x: 5, y: 11 });
});

test('non-finite points and zero zoom reject with stable fields', () => {
  const manager = new CameraManager();
  manager.register('camera');
  manager.setPosition('camera', 1, 2);
  const before = manager.getState('camera');

  assert.throws(
    () => manager.screenToWorld({ x: NaN, y: 1 }, 'camera'),
    (error) =>
      error instanceof CameraError &&
      error.code === CAMERA_ERROR_CODES.INVALID_POINT &&
      error.phase === 'screenToWorld' &&
      error.field === 'x'
  );
  assert.throws(
    () => manager.worldToScreen({ x: 1, y: Infinity }, 'camera'),
    (error) =>
      error.code === CAMERA_ERROR_CODES.INVALID_POINT &&
      error.phase === 'worldToScreen' &&
      error.field === 'y'
  );
  assert.throws(
    () => manager.setZoom('camera', 0),
    (error) =>
      error.code === CAMERA_ERROR_CODES.INVALID_ZOOM &&
      error.phase === 'setZoom' &&
      error.field === 'zoom'
  );
  assert.deepEqual(manager.getState('camera'), before);

  const invalidFrame = {
    _id: 'camera',
    _position: { x: 0, y: 0 },
    _rotation: 0,
    _zoom: 0,
    _viewport: { width: 100, height: 100 },
    _bounds: null
  };
  assert.throws(
    () => invertPoint({ x: 50, y: 50 }, invalidFrame),
    (error) =>
      error instanceof CameraError &&
      error.code === CAMERA_ERROR_CODES.INVALID_ZOOM &&
      error.phase === 'screenToWorld' &&
      error.field === 'zoom'
  );
});
