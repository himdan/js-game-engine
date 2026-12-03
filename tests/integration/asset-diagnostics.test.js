import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ASSET_ERROR_CODES,
  AssetManager,
  AssetManagerState,
  Engine
} from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';

const DIAGNOSTICS_KEYS = [
  'state',
  'assetCount',
  'assetIds',
  'lastOperation',
  'lastFailure'
];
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

test('engine and manager share exact asset diagnostics without changing engine.info', async () => {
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
  const other = new AssetManager();
  other.register('isolated', { locator: 'isolated.png' });
  const isolatedBefore = other.diagnostics;

  const manager = new AssetManager();
  const pending = manager.register('pending', { locator: 'pending.png' });
  const loaded = manager.register('loaded', { locator: 'loaded.png' });
  const failed = manager.register('failed', { locator: 'failed.png' });
  manager.requestLoad(loaded);
  manager.complete(loaded, { value: 42 });
  manager.requestLoad(failed);
  manager.fail(failed, { code: 'DECODE_FAILED', message: 'Unable to decode' });
  assert.throws(
    () => manager.getState(9999),
    (error) => error.code === ASSET_ERROR_CODES.UNKNOWN_ASSET
  );

  const infoKeys = Object.keys(engine.info);
  engine.attachAssets(manager);
  await engine.initialize();
  engine.start();

  assert.equal(engine.assets, manager);
  assert.equal(engine.assets.diagnostics, manager.diagnostics);
  const diagnostics = manager.diagnostics;
  assert.deepEqual(Object.keys(diagnostics), DIAGNOSTICS_KEYS);
  assert.equal(diagnostics.state, AssetManagerState.ACTIVE);
  assert.equal(diagnostics.assetCount, 3);
  assert.deepEqual([...diagnostics.assetIds], [pending.id, loaded.id, failed.id]);
  assert.deepEqual(Object.keys(diagnostics.lastOperation), OPERATION_KEYS);
  assert.equal(diagnostics.lastOperation.operation, 'lifecycle');
  assert.equal(diagnostics.lastOperation.outcome, 'success');
  assert.deepEqual(Object.keys(diagnostics.lastFailure), FAILURE_KEYS);
  assert.equal(diagnostics.lastFailure.code, ASSET_ERROR_CODES.UNKNOWN_ASSET);
  assert.equal(diagnostics.lastFailure.assetId, 9999);
  assert.ok(Object.isFrozen(diagnostics));
  assert.ok(Object.isFrozen(diagnostics.assetIds));
  assert.ok(Object.isFrozen(diagnostics.lastOperation));
  assert.ok(Object.isFrozen(diagnostics.lastFailure));
  assert.deepEqual(Object.keys(engine.info), infoKeys);
  assert.equal(other.diagnostics, isolatedBefore);
  assert.equal(other.diagnostics.assetCount, 1);

  manager.release(pending);
  engine.pause();
  const suspended = engine.assets.diagnostics;
  assert.equal(suspended.state, AssetManagerState.SUSPENDED);
  assert.equal(suspended.assetCount, 2);
  assert.deepEqual([...suspended.assetIds], [loaded.id, failed.id]);
  assert.equal(suspended.lastOperation.operation, 'lifecycle');
  assert.equal(suspended.lastFailure.code, ASSET_ERROR_CODES.UNKNOWN_ASSET);

  engine.dispose();
  const disposed = engine.assets.diagnostics;
  assert.equal(disposed.state, AssetManagerState.DISPOSED);
  assert.equal(disposed.assetCount, 0);
  assert.deepEqual([...disposed.assetIds], []);
  assert.equal(disposed.lastOperation.operation, 'dispose');
  assert.equal(disposed.lastOperation.outcome, 'success');
  assert.equal(disposed.lastFailure.code, ASSET_ERROR_CODES.UNKNOWN_ASSET);
  assert.deepEqual(Object.keys(disposed), DIAGNOSTICS_KEYS);
  assert.deepEqual(Object.keys(disposed.lastOperation), OPERATION_KEYS);
  assert.ok(Object.isFrozen(disposed));
  assert.deepEqual(Object.keys(engine.info), infoKeys);
  assert.equal(other.diagnostics, isolatedBefore);
});
