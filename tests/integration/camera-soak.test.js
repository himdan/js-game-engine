import assert from 'node:assert/strict';
import { test } from 'node:test';
import { performance } from 'node:perf_hooks';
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

const CAMERAS = 1000;
const UPDATES = 1000;
const READS = 10000;
const CYCLES = 100;
const BUDGET_MS = 0.167; // 1 percent of the 16.67 ms frame budget

function harness() {
  const surface = new FakeRenderingSurface();
  const scheduler = new FakeFrameScheduler();
  const renderer = new FakeRenderer();
  const documentObject = new FakeDocument({
    elements: new Map([['#game', surface]])
  });
  const engine = new Engine(
    { canvas: '#game' },
    {
      document: documentObject,
      clock: new FakeClock(0),
      scheduler,
      renderer,
      logger: { debug() {} }
    }
  );
  return { engine, document: documentObject };
}

test('1,000 cameras, 1,000 updates, 10,000 point reads and 100 engine cycles stay bounded', async () => {
  const manager = new CameraManager();
  for (let index = 0; index < CAMERAS; index += 1) {
    const id = `e${index + 1}`;
    manager.register(id);
    manager.setViewport(id, 640, 360);
    manager.setRotation(id, (index % 30) / 30);
    manager.setZoom(id, 1 + (index % 5) / 10);
    manager.setPosition(id, index * 0.25, -index * 0.25);
  }
  for (let index = 0; index < UPDATES; index += 1) {
    manager.setPosition(`e${(index % CAMERAS) + 1}`, index % 200, index % 150);
  }

  assert.equal(manager.cameraIds.length, CAMERAS);
  assert.equal(manager.getActive().id, 'e1');
  assert.throws(
    () => manager.setZoom('e1', 0),
    (error) =>
      error.code === CAMERA_ERROR_CODES.INVALID_ZOOM && error.field === 'zoom'
  );

  const heldPoint = manager.getState('e1000').position;
  const held = manager.worldToScreen(heldPoint, 'e1000');
  const start = performance.now();
  for (let read = 0; read < READS; read += 1) {
    manager.worldToScreen(
      { x: (read % 200) - 100, y: (read % 150) - 75 },
      `e${(read % CAMERAS) + 1}`
    );
  }
  const elapsed = performance.now() - start;
  const mean = elapsed / READS;

  assert.ok(mean < BUDGET_MS, `mean point-read handoff ${mean}ms exceeded ${BUDGET_MS}ms`);
  assert.ok(Object.isFrozen(held));
  assert.deepEqual(Object.keys(held), ['x', 'y']);
  assert.deepEqual(held, { x: 320, y: 180 });

  const state = manager.getState('e1000');
  assert.ok(Object.isFrozen(state));
  assert.deepEqual(Object.keys(state), ['position', 'rotation', 'zoom', 'viewport', 'bounds']);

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
  assert.equal(diagnostics.cameraCount, CAMERAS);
  assert.deepEqual(diagnostics.cameraIds, manager.cameraIds);
  assert.equal(diagnostics.activeCameraId, 'e1');
  assert.deepEqual(Object.keys(diagnostics.lastOperation), [
    'sequence',
    'operation',
    'cameraId',
    'outcome',
    'code',
    'phase',
    'field'
  ]);
  assert.equal(diagnostics.lastOperation.operation, 'worldToScreen');
  assert.equal(diagnostics.lastOperation.outcome, 'success');
  assert.equal(diagnostics.lastOperation.code, null);
  assert.equal(diagnostics.lastOperation.phase, null);
  assert.equal(diagnostics.lastOperation.field, null);
  assert.deepEqual(Object.keys(diagnostics.lastFailure), [
    'code',
    'message',
    'phase',
    'field',
    'cameraId'
  ]);
  assert.equal(diagnostics.lastFailure.code, CAMERA_ERROR_CODES.INVALID_ZOOM);
  assert.equal(diagnostics.lastFailure.field, 'zoom');
  assert.equal(diagnostics.lastFailure.cameraId, 'e1');

  assert.deepEqual(manager.worldToScreen(heldPoint, 'e1000'), held);
  assert.equal(manager.cameraIds.length, CAMERAS);

  // Engine.stop() is terminal, so every cycle uses a fresh engine; the next cycle's
  // start follows the previous stop and preserves the pause → resume → stop → start tuple.
  for (let cycle = 0; cycle < CYCLES; cycle += 1) {
    const { engine, document } = harness();
    const entities = new EntityManager();
    const cyclic = new CameraManager();
    const first = entities.createEntity();
    const second = entities.createEntity();
    const firstCamera = cyclic.register(first);
    cyclic.register(second);
    cyclic.setViewport(firstCamera, 320, 180);
    cyclic.setPosition(firstCamera, cycle, -cycle);
    cyclic.setRotation(firstCamera, (cycle % 12) * (Math.PI / 12));
    cyclic.setZoom(firstCamera, 1 + (cycle % 5) / 10);
    const snapshot = cyclic.getState(firstCamera);

    engine.attachEntities(entities);
    engine.attachCameras(cyclic);
    await engine.initialize();
    assert.equal(cyclic.state, CameraManagerState.ACTIVE);

    engine.start();
    engine.pause();
    assert.equal(cyclic.state, CameraManagerState.SUSPENDED);
    engine.resume();
    assert.equal(cyclic.state, CameraManagerState.ACTIVE);

    document.setVisibility(true);
    assert.equal(cyclic.state, CameraManagerState.SUSPENDED);
    document.setVisibility(false);
    assert.equal(cyclic.state, CameraManagerState.ACTIVE);

    engine.stop();
    assert.equal(cyclic.state, CameraManagerState.SUSPENDED);
    assert.deepEqual(cyclic.getState(firstCamera), snapshot);
    assert.equal(cyclic.getActive(), firstCamera);

    entities.destroyEntity(first);
    assert.equal(cyclic.getActive().id, second.id);
    assert.deepEqual(cyclic.cameraIds, [second.id]);

    engine.dispose();
    assert.equal(cyclic.state, CameraManagerState.DISPOSED);
    assert.deepEqual(cyclic.cameraIds, []);
    assert.equal(cyclic.diagnostics.state, CameraManagerState.DISPOSED);
    assert.equal(cyclic.diagnostics.cameraCount, 0);
  }

  assert.deepEqual(manager.worldToScreen(heldPoint, 'e1000'), held);
  assert.deepEqual(manager.cameraIds, diagnostics.cameraIds);
});
