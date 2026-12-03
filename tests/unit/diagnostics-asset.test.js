import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ASSET_ERROR_CODES,
  AssetManager,
  AssetManagerState,
  AssetState
} from '../../src/index.js';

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

test('diagnostics expose ordered frozen fields and cache until an observable change', () => {
  const manager = new AssetManager();
  const first = manager.register('first', { locator: 'first.png' });
  const second = manager.register('second', { locator: 'second.png' });
  const initial = manager.diagnostics;

  assert.deepEqual(Object.keys(initial), DIAGNOSTICS_KEYS);
  assert.equal(initial.state, AssetManagerState.DETACHED);
  assert.equal(initial.assetCount, 2);
  assert.deepEqual([...initial.assetIds], [first.id, second.id]);
  assert.deepEqual(Object.keys(initial.lastOperation), OPERATION_KEYS);
  assert.equal(initial.lastOperation.operation, 'register');
  assert.equal(initial.lastOperation.outcome, 'success');
  assert.equal(initial.lastOperation.assetId, second.id);
  assert.equal(initial.lastFailure, null);
  assert.ok(Object.isFrozen(initial));
  assert.ok(Object.isFrozen(initial.assetIds));
  assert.ok(Object.isFrozen(initial.lastOperation));

  const sequence = initial.lastOperation.sequence;
  for (let read = 0; read < 5; read += 1) {
    manager.getState(first);
    manager.hasAsset(second);
    assert.equal(manager.hasAsset(9999), false);
    assert.equal(manager.hasAsset(null), false);
    assert.deepEqual([...manager.assetIds], [first.id, second.id]);
    assert.equal(manager.diagnostics, initial);
  }
  assert.equal(initial.lastOperation.sequence, sequence);

  manager.requestLoad(first);
  const updated = manager.diagnostics;
  assert.notEqual(updated, initial);
  assert.equal(updated.lastOperation.operation, 'requestLoad');
  assert.equal(updated.lastOperation.outcome, 'success');
  assert.equal(updated.lastOperation.assetId, first.id);
  assert.equal(updated.lastOperation.sequence, sequence + 1);
  assert.deepEqual(Object.keys(updated.lastOperation), OPERATION_KEYS);
  assert.equal(initial.lastOperation.operation, 'register');
  assert.equal(manager.getState(first).state, AssetState.LOADING);
});

test('latest rejection is retained while later successful operations remain visible', () => {
  const manager = new AssetManager();
  const handle = manager.register('hero', { locator: 'hero.png' });

  assert.throws(
    () => manager.getState(9999),
    (error) => error.code === ASSET_ERROR_CODES.UNKNOWN_ASSET
  );

  const rejected = manager.diagnostics;
  assert.equal(rejected.lastOperation.outcome, 'rejected');
  assert.equal(rejected.lastOperation.operation, 'getState');
  assert.equal(rejected.lastOperation.code, ASSET_ERROR_CODES.UNKNOWN_ASSET);
  assert.equal(rejected.lastOperation.phase, 'getState');
  assert.equal(rejected.lastOperation.field, 'target');
  assert.deepEqual(Object.keys(rejected.lastFailure), FAILURE_KEYS);
  assert.equal(rejected.lastFailure.code, ASSET_ERROR_CODES.UNKNOWN_ASSET);
  assert.equal(rejected.lastFailure.phase, 'getState');
  assert.equal(rejected.lastFailure.field, 'target');
  assert.equal(rejected.lastFailure.assetId, 9999);
  assert.ok(Object.isFrozen(rejected.lastFailure));

  manager.requestLoad(handle);
  manager.complete(handle, { value: 1 });
  const completed = manager.diagnostics;
  assert.equal(completed.lastOperation.operation, 'complete');
  assert.equal(completed.lastOperation.outcome, 'success');
  assert.equal(completed.lastOperation.code, null);
  assert.deepEqual(completed.lastFailure, rejected.lastFailure);
  assert.notEqual(completed.lastFailure, rejected.lastFailure);
});

test('caller-supplied failures do not replace the latest rejection record', () => {
  const manager = new AssetManager();
  const handle = manager.register('hero', { locator: 'hero.png' });

  assert.throws(
    () => manager.register('  ', { locator: 'bad.png' }),
    (error) => error.code === ASSET_ERROR_CODES.INVALID_NAME
  );
  const rejection = manager.diagnostics.lastFailure;

  manager.requestLoad(handle);
  manager.fail(handle, { code: 'DECODE_FAILED', message: 'Invalid image' });

  const snapshot = manager.getState(handle);
  assert.equal(snapshot.state, AssetState.FAILED);
  assert.equal(snapshot.failure.code, 'DECODE_FAILED');
  assert.equal(snapshot.failure.phase, 'fail');
  assert.deepEqual(manager.diagnostics.lastFailure, rejection);
  assert.equal(manager.diagnostics.lastOperation.operation, 'fail');
  assert.equal(manager.diagnostics.lastOperation.outcome, 'success');
});

test('post-disposal diagnostics remain frozen, readable and empty', () => {
  const manager = new AssetManager();
  const first = manager.register('first', { locator: 'first.png' });
  const second = manager.register('second', { locator: 'second.png' });
  manager.requestLoad(second);
  manager.fail(second, { code: 'BAD_DATA', message: 'Invalid data' });
  assert.throws(
    () => manager.getState(9999),
    (error) => error.code === ASSET_ERROR_CODES.UNKNOWN_ASSET
  );
  const failureBeforeDisposal = manager.diagnostics.lastFailure;

  manager.dispose();
  const disposed = manager.diagnostics;

  assert.deepEqual(Object.keys(disposed), DIAGNOSTICS_KEYS);
  assert.equal(disposed.state, AssetManagerState.DISPOSED);
  assert.equal(disposed.assetCount, 0);
  assert.deepEqual([...disposed.assetIds], []);
  assert.equal(disposed.lastOperation.operation, 'dispose');
  assert.equal(disposed.lastOperation.outcome, 'success');
  assert.deepEqual(disposed.lastFailure, failureBeforeDisposal);
  assert.ok(Object.isFrozen(disposed));
  assert.ok(Object.isFrozen(disposed.assetIds));
  assert.ok(Object.isFrozen(disposed.lastOperation));
  assert.ok(Object.isFrozen(disposed.lastFailure));
  assert.equal(manager.diagnostics, disposed);
  assert.throws(
    () => manager.getState(first),
    (error) => error.code === ASSET_ERROR_CODES.ASSET_DESTROYED
  );
  assert.notEqual(manager.diagnostics, disposed);
  assert.equal(manager.diagnostics.state, AssetManagerState.DISPOSED);
});
