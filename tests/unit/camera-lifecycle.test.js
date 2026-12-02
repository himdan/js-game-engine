import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CameraError,
  CameraManager,
  CameraManagerState,
  CameraState,
  CAMERA_ERROR_CODES
} from '../../src/index.js';
import { FakeCameraObserver } from '../fakes/FakeCameraObserver.js';

test('manager lifecycle transitions are explicit, idempotent and reject invalid steps', () => {
  const manager = new CameraManager();
  const camera = manager.register('camera');
  manager.setPosition(camera, 3, 4);

  assert.equal(manager.state, CameraManagerState.DETACHED);
  assert.equal(manager.attach(), manager);
  assert.equal(manager.state, CameraManagerState.ACTIVE);
  assert.equal(manager.attach(), manager);
  assert.equal(manager.suspend(), manager);
  assert.equal(manager.state, CameraManagerState.SUSPENDED);
  assert.equal(manager.suspend(), manager);
  assert.equal(manager.resume(), manager);
  assert.equal(manager.state, CameraManagerState.ACTIVE);
  assert.equal(manager.resume(), manager);

  assert.deepEqual(manager.getState(camera), {
    position: { x: 3, y: 4 },
    rotation: 0,
    zoom: 1,
    viewport: { width: 1, height: 1 },
    bounds: null
  });
  assert.equal(camera.state, CameraState.LIVE);

  const fresh = new CameraManager();
  assert.throws(
    () => fresh.suspend(),
    (error) =>
      error instanceof CameraError &&
      error.code === CAMERA_ERROR_CODES.INVALID_TRANSITION &&
      error.phase === 'lifecycle' &&
      error.field === 'state'
  );
  assert.throws(
    () => fresh.resume(),
    (error) => error.code === CAMERA_ERROR_CODES.INVALID_TRANSITION
  );
  assert.equal(fresh.state, CameraManagerState.DETACHED);
});

test('suspended managers still answer reads and projections', () => {
  const manager = new CameraManager();
  manager.register('camera');
  manager.setPosition('camera', 10, 20);
  manager.setViewport('camera', 200, 100);
  manager.attach();
  manager.suspend();

  assert.deepEqual(manager.getState('camera'), {
    position: { x: 10, y: 20 },
    rotation: 0,
    zoom: 1,
    viewport: { width: 200, height: 100 },
    bounds: null
  });
  assert.deepEqual(manager.worldToScreen({ x: 10, y: 20 }), { x: 100, y: 50 });
  assert.deepEqual(manager.screenToWorld({ x: 100, y: 50 }), { x: 10, y: 20 });
});

test('entity destruction removes cameras, promotes fallback and ignores unknown identities', () => {
  const manager = new CameraManager();
  const first = manager.register('e1');
  const second = manager.register('e2');
  const third = manager.register('e3');
  manager.setActive(first);
  manager._entityObserver = new FakeCameraObserver();

  const sequenceBefore = manager.diagnostics.lastOperation.sequence;
  manager.onEntityDestroyed('missing');
  assert.equal(manager.diagnostics.lastOperation.sequence, sequenceBefore);

  manager.onEntityDestroyed('e1');
  assert.equal(manager.getActive(), second);
  assert.equal(first.state, CameraState.DESTROYED);
  assert.deepEqual(manager.cameraIds, ['e2', 'e3']);
  assert.equal(manager.diagnostics.lastOperation.operation, 'destroy');
  assert.equal(manager.diagnostics.lastOperation.cameraId, 'e1');

  manager.onEntityDestroyed('e2');
  assert.equal(manager.getActive(), third);
  manager.onEntityDestroyed('e3');
  assert.equal(manager.getActive(), null);
  assert.deepEqual(manager.cameraIds, []);

  assert.throws(
    () => manager.getState('e1'),
    (error) => error.code === CAMERA_ERROR_CODES.CAMERA_DESTROYED
  );

  manager.onEntityManagerDisposed();
  assert.equal(manager._entityObserver, null);
});

test('disposal is terminal, idempotent and keeps diagnostics readable', () => {
  const manager = new CameraManager();
  const first = manager.register('e1');
  const second = manager.register('e2');
  manager.setBounds(first, { minX: 0, minY: 0, maxX: 10, maxY: 10 });
  manager._entityObserver = new FakeCameraObserver();
  manager.attach();

  const sequenceBefore = manager.diagnostics.lastOperation.sequence;
  assert.equal(manager.dispose(), manager);
  const afterDispose = manager.diagnostics;
  assert.equal(manager.state, CameraManagerState.DISPOSED);
  assert.deepEqual(manager.cameraIds, []);
  assert.equal(manager.getActive(), null);
  assert.equal(first.state, CameraState.DESTROYED);
  assert.equal(second.state, CameraState.DESTROYED);
  assert.equal(first._bounds, null);
  assert.equal(manager._entityObserver, null);
  assert.equal(afterDispose.state, CameraManagerState.DISPOSED);
  assert.equal(afterDispose.cameraCount, 0);
  assert.deepEqual(afterDispose.cameraIds, []);
  assert.equal(afterDispose.lastOperation.operation, 'dispose');
  assert.equal(afterDispose.lastOperation.sequence, sequenceBefore + 1);

  assert.equal(manager.dispose(), manager);
  assert.equal(manager.diagnostics, afterDispose);
  assert.equal(manager.diagnostics.lastOperation.sequence, sequenceBefore + 1);

  assert.throws(
    () => manager.setPosition('e1', 1, 2),
    (error) =>
      error instanceof CameraError &&
      error.code === CAMERA_ERROR_CODES.MANAGER_DISPOSED &&
      error.phase === 'setPosition' &&
      error.field === 'state'
  );
  assert.throws(
    () => manager.worldToScreen({ x: 0, y: 0 }),
    (error) => error.code === CAMERA_ERROR_CODES.MANAGER_DISPOSED
  );
  assert.deepEqual(manager.cameraIds, []);
  assert.equal(manager.diagnostics.state, CameraManagerState.DISPOSED);

  const fresh = new CameraManager();
  assert.deepEqual(fresh.cameraIds, []);
  fresh.register('new');
  assert.deepEqual(fresh.cameraIds, ['new']);
});
