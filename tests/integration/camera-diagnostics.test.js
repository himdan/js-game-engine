import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CAMERA_ERROR_CODES,
  CameraManager,
  CameraManagerState,
  Engine,
  EntityManager
} from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';

test('engine exposes shared camera diagnostics without changing engine.info', async () => {
  const surface = new FakeRenderingSurface();
  const engine = new Engine(
    { canvas: '#game' },
    {
      document: new FakeDocument({ elements: new Map([['#game', surface]]) }),
      clock: new FakeClock(0),
      scheduler: new FakeFrameScheduler(),
      renderer: new FakeRenderer(),
      logger: { debug() {} }
    }
  );
  const entities = new EntityManager();
  const cameras = new CameraManager();
  const first = entities.createEntity();
  const second = entities.createEntity();
  cameras.register(first);
  cameras.register(second);
  cameras.setPosition(first, 3, 4);
  assert.throws(() => cameras.setZoom(second, 0));

  const infoKeys = Object.keys(engine.info);
  engine.attachEntities(entities);
  engine.attachCameras(cameras);
  await engine.initialize();

  assert.equal(engine.cameras, cameras);
  assert.equal(engine.cameras.diagnostics, cameras.diagnostics);
  const diagnostics = engine.cameras.diagnostics;
  assert.deepEqual(Object.keys(diagnostics), [
    'state',
    'cameraCount',
    'cameraIds',
    'activeCameraId',
    'lastOperation',
    'lastFailure'
  ]);
  assert.equal(diagnostics.cameraCount, 2);
  assert.deepEqual(diagnostics.cameraIds, [first.id, second.id]);
  assert.equal(diagnostics.activeCameraId, first.id);
  assert.equal(diagnostics.lastOperation.operation, 'lifecycle');
  assert.equal(diagnostics.lastOperation.outcome, 'success');
  assert.equal(diagnostics.lastFailure.code, CAMERA_ERROR_CODES.INVALID_ZOOM);
  assert.equal(diagnostics.lastFailure.cameraId, second.id);
  assert.deepEqual(Object.keys(engine.info), infoKeys);

  engine.dispose();
  const afterDisposal = engine.cameras.diagnostics;
  assert.equal(afterDisposal.state, CameraManagerState.DISPOSED);
  assert.equal(afterDisposal.cameraCount, 0);
  assert.deepEqual(afterDisposal.cameraIds, []);
  assert.equal(afterDisposal.activeCameraId, null);
  assert.equal(afterDisposal.lastOperation.operation, 'dispose');
  assert.equal(afterDisposal.lastFailure.code, CAMERA_ERROR_CODES.INVALID_ZOOM);
  assert.deepEqual(Object.keys(engine.info), infoKeys);
});
