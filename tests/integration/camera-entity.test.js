import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CameraManager } from '../../src/index.js';
import { FakeEntitySink } from '../fakes/FakeEntitySink.js';

test('registration accepts entity identities and entity-like objects without coupling', () => {
  const sink = new FakeEntitySink();
  const firstId = sink.create();
  const secondId = sink.create();
  const manager = new CameraManager();
  const other = new CameraManager();

  const first = manager.register(firstId);
  const second = manager.register({ id: secondId });

  assert.equal(first.entityId, 'e1');
  assert.equal(second.entityId, 'e2');
  assert.deepEqual(manager.cameraIds, ['e1', 'e2']);
  assert.equal(manager.getActive(), first);
  assert.deepEqual(other.cameraIds, []);

  manager.setPosition(first, 3, 4);
  manager.setZoom(first, 2);
  assert.deepEqual(manager.getState(first), {
    position: { x: 3, y: 4 },
    rotation: 0,
    zoom: 2,
    viewport: { width: 1, height: 1 },
    bounds: null
  });
  assert.deepEqual(manager.getState(second), {
    position: { x: 0, y: 0 },
    rotation: 0,
    zoom: 1,
    viewport: { width: 1, height: 1 },
    bounds: null
  });
  assert.equal(other.hasCamera(firstId), false);
  assert.equal(other.hasCamera(secondId), false);
  assert.deepEqual(manager.getState('e2'), manager.getState(second));

  sink.sample('after-camera-registration', manager);
  assert.equal(sink.samples.length, 1);
  assert.deepEqual(sink.samples[0].cameraIds, ['e1', 'e2']);
  assert.equal(sink.samples[0].activeCameraId, 'e1');
  assert.equal(sink.samples[0].operation.operation, 'setZoom');
});

test('rejections and foreign references leave both registries, bounds and active selection intact', () => {
  const sink = new FakeEntitySink();
  const manager = new CameraManager();
  sink.attachCameraObserver(manager);
  const first = manager.register(sink.create());
  const second = manager.register(sink.create());
  manager.setBounds(first, { minX: 0, minY: 0, maxX: 50, maxY: 50 });
  manager.setPosition(first, 5, 6);
  manager.setActive(second);

  const other = new CameraManager();
  const foreign = other.register('x1');
  const beforeFirst = manager.getState(first);
  const beforeSecond = manager.getState(second);
  const beforeForeign = other.getState(foreign);
  const beforeIds = manager.cameraIds;
  const beforeOtherIds = other.cameraIds;

  assert.throws(() => manager.setZoom(foreign, 4), (error) => error.code === 'FOREIGN_CAMERA');
  assert.throws(
    () => manager.setPosition({ id: 'x1', _owner: other }, 1, 2),
    (error) => error.code === 'FOREIGN_CAMERA'
  );
  assert.throws(() => manager.setPosition('missing', 1, 2), (error) => error.code === 'UNKNOWN_CAMERA');
  assert.throws(
    () => manager.setBounds(first, { minX: 10, minY: 0, maxX: 0, maxY: 10 }),
    (error) => error.code === 'INVALID_BOUNDS'
  );

  assert.deepEqual(manager.getState(first), beforeFirst);
  assert.deepEqual(manager.getState(second), beforeSecond);
  assert.deepEqual(other.getState(foreign), beforeForeign);
  assert.deepEqual(manager.cameraIds, beforeIds);
  assert.deepEqual(other.cameraIds, beforeOtherIds);
  assert.equal(manager.getActive(), second);
  assert.equal(other.getActive(), foreign);
});
