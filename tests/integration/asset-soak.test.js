import assert from 'node:assert/strict';
import { test } from 'node:test';
import { performance } from 'node:perf_hooks';
import {
  ASSET_ERROR_CODES,
  AssetManager,
  AssetManagerState,
  AssetState,
  Engine
} from '../../src/index.js';
import { FakeAssetSource } from '../fakes/FakeAssetSource.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';

const ASSETS = 1000;
const UPDATES = 1000;
const READS = 10000;
const CYCLES = 100;
const BUDGET_MS = 0.167; // 1 percent of the 16.67 ms frame budget

const OPERATION_KEYS = [
  'sequence',
  'operation',
  'assetId',
  'outcome',
  'code',
  'phase',
  'field'
];
const FAILURE_KEYS = ['code', 'message', 'phase', 'field', 'assetId'];
const DIAGNOSTICS_KEYS = [
  'state',
  'assetCount',
  'assetIds',
  'lastOperation',
  'lastFailure'
];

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

test('1,000 assets, 1,000 updates, 10,000 reads and 100 engine cycles stay bounded', async () => {
  const fakeSource = new FakeAssetSource({
    sources: [
      { kind: 'sprite', slot: 0 },
      { kind: 'audio', slot: 1 },
      { kind: 'config', slot: 2 }
    ]
  });
  const manager = new AssetManager();
  const handles = [];
  for (let index = 0; index < ASSETS; index += 1) {
    handles.push(manager.register(`asset-${index + 1}`, fakeSource.nextSource()));
  }
  fakeSource.results = new Map(
    handles.map((handle) => [handle.id, { assetId: handle.id, value: 'loaded' }])
  );
  fakeSource.failures = new Map(
    handles.map((handle) => [
      handle.id,
      { code: 'INJECTED_FAILURE', message: `Failure for ${handle.id}` }
    ])
  );

  assert.equal(manager.assetIds.length, ASSETS);
  assert.equal(manager.assetIds[0], 1);
  assert.equal(manager.assetIds[ASSETS - 1], ASSETS);
  assert.ok(Object.isFrozen(manager.assetIds));

  let loaded = 0;
  let failed = 0;
  for (let index = 0; index < UPDATES; index += 1) {
    const handle = handles[index];
    manager.requestLoad(handle);
    if (index % 2 === 0) {
      manager.complete(handle, fakeSource.resultFor(handle.id));
      loaded += 1;
    } else {
      manager.fail(handle, fakeSource.failureFor(handle.id));
      failed += 1;
    }
  }
  assert.equal(loaded, 500);
  assert.equal(failed, 500);
  assert.equal(manager.getState(handles[0]).state, AssetState.LOADED);
  assert.equal(manager.getState(handles[1]).state, AssetState.FAILED);

  const heldLoaded = manager.getState(handles[0]);
  const heldFailed = manager.getState(handles[1]);
  const sequenceBeforeLateCompletions = manager.diagnostics.lastOperation.sequence;
  for (let index = 0; index < ASSETS; index += 1) {
    manager.complete(handles[index], { late: true });
    manager.fail(handles[index], { code: 'LATE', message: 'Late failure' });
  }
  assert.equal(
    manager.diagnostics.lastOperation.sequence,
    sequenceBeforeLateCompletions
  );

  assert.throws(
    () => manager.getState(Number.MAX_SAFE_INTEGER),
    (error) => error.code === ASSET_ERROR_CODES.UNKNOWN_ASSET
  );
  const diagnosticBeforeReads = manager.diagnostics;
  const sequenceBeforeReads = diagnosticBeforeReads.lastOperation.sequence;

  const start = performance.now();
  for (let read = 0; read < READS; read += 1) {
    if (read % 2 === 0) {
      manager.getState(handles[read % ASSETS]);
    } else {
      manager.diagnostics;
    }
  }
  const elapsed = performance.now() - start;
  const mean = elapsed / READS;

  assert.ok(
    mean < BUDGET_MS,
    `mean read handoff ${mean}ms exceeded ${BUDGET_MS}ms`
  );
  assert.equal(manager.diagnostics.lastOperation.sequence, sequenceBeforeReads);
  assert.deepEqual(manager.getState(handles[0]), heldLoaded);
  assert.deepEqual(manager.getState(handles[1]), heldFailed);
  assert.deepEqual(Object.keys(heldLoaded), [
    'id',
    'name',
    'source',
    'state',
    'result',
    'failure'
  ]);
  assert.ok(Object.isFrozen(heldLoaded));
  assert.equal(heldLoaded.result.assetId, 1);
  assert.equal(heldFailed.failure.code, 'INJECTED_FAILURE');
  assert.ok(Object.isFrozen(heldFailed.failure));

  const diagnostics = manager.diagnostics;
  assert.deepEqual(Object.keys(diagnostics), DIAGNOSTICS_KEYS);
  assert.equal(diagnostics.state, AssetManagerState.DETACHED);
  assert.equal(diagnostics.assetCount, ASSETS);
  assert.deepEqual([...diagnostics.assetIds], [...manager.assetIds]);
  assert.deepEqual(Object.keys(diagnostics.lastOperation), OPERATION_KEYS);
  assert.equal(diagnostics.lastOperation.outcome, 'rejected');
  assert.equal(diagnostics.lastOperation.code, ASSET_ERROR_CODES.UNKNOWN_ASSET);
  assert.equal(diagnostics.lastOperation.phase, 'getState');
  assert.equal(diagnostics.lastOperation.field, 'target');
  assert.deepEqual(Object.keys(diagnostics.lastFailure), FAILURE_KEYS);
  assert.equal(diagnostics.lastFailure.code, ASSET_ERROR_CODES.UNKNOWN_ASSET);
  assert.equal(diagnostics.lastFailure.assetId, Number.MAX_SAFE_INTEGER);
  assert.ok(Object.isFrozen(diagnostics));
  assert.ok(Object.isFrozen(diagnostics.assetIds));
  assert.ok(Object.isFrozen(diagnostics.lastOperation));
  assert.ok(Object.isFrozen(diagnostics.lastFailure));

  // Engine.stop() ends a lifecycle, so each cycle uses a fresh engine; the next
  // cycle's start follows the previous stop as pause → resume → stop → start.
  for (let cycle = 0; cycle < CYCLES; cycle += 1) {
    const { engine, document: documentObject } = harness();
    const cyclic = new AssetManager();
    const pending = cyclic.register('pending', { locator: 'pending.png' });
    const loadedHandle = cyclic.register('loaded', { locator: 'loaded.png' });
    cyclic.requestLoad(loadedHandle);
    cyclic.complete(loadedHandle, { cycle });
    const pendingBefore = cyclic.getState(pending);
    const loadedBefore = cyclic.getState(loadedHandle);

    engine.attachAssets(cyclic);
    await engine.initialize();
    assert.equal(cyclic.state, AssetManagerState.ACTIVE);

    engine.start();
    engine.pause();
    assert.equal(cyclic.state, AssetManagerState.SUSPENDED);
    cyclic.requestLoad(pending); // operations remain available while suspended
    engine.resume();
    assert.equal(cyclic.state, AssetManagerState.ACTIVE);

    documentObject.setVisibility(true);
    assert.equal(cyclic.state, AssetManagerState.SUSPENDED);
    documentObject.setVisibility(false);
    assert.equal(cyclic.state, AssetManagerState.ACTIVE);

    engine.stop();
    assert.equal(cyclic.state, AssetManagerState.SUSPENDED);
    assert.deepEqual(cyclic.getState(pending).state, AssetState.LOADING);
    assert.deepEqual(cyclic.getState(loadedHandle), loadedBefore);
    assert.equal(pendingBefore.state, AssetState.PENDING);
    assert.equal(loadedBefore.result.cycle, cycle);

    engine.dispose();
    assert.equal(cyclic.state, AssetManagerState.DISPOSED);
    assert.equal(cyclic.diagnostics.state, AssetManagerState.DISPOSED);
    assert.equal(cyclic.diagnostics.assetCount, 0);
    assert.deepEqual([...cyclic.diagnostics.assetIds], []);
  }

  assert.deepEqual(manager.getState(handles[0]), heldLoaded);
  assert.deepEqual([...manager.assetIds], [...diagnostics.assetIds]);
});
