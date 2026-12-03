import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ASSET_ERROR_CODES,
  Asset,
  AssetManager,
  AssetManagerState,
  AssetState
} from '../../src/index.js';
import { FakeAssetSink } from '../fakes/FakeAssetSink.js';

function assertAssetError(operation, code, field) {
  assert.throws(
    operation,
    (error) => {
      assert.equal(error.name, 'AssetError');
      assert.equal(error.code, code);
      assert.equal(error.field, field);
      assert.ok(error.message.length > 0);
      assert.ok(Object.isFrozen(error.details));
      return true;
    }
  );
}

test('registration exposes a frozen opaque handle with deterministic defaults', () => {
  const manager = new AssetManager();
  const source = { locator: 'hero.png' };

  const handle = manager.register('hero', source);

  assert.ok(handle instanceof Asset);
  assert.equal(handle.id, 1);
  assert.equal(handle.name, 'hero');
  assert.deepEqual(Object.keys(handle), []);
  assert.equal(handle.owner, undefined);
  assert.equal(handle.source, undefined);
  assert.equal(handle.state, undefined);
  assert.ok(Object.isFrozen(handle));
  assert.equal(manager.state, AssetManagerState.DETACHED);
  assert.deepEqual([...manager.assetIds], [1]);
  assert.ok(Object.isFrozen(manager.assetIds));

  const snapshot = manager.getState(handle);
  assert.deepEqual(Object.keys(snapshot), [
    'id',
    'name',
    'source',
    'state',
    'result',
    'failure'
  ]);
  assert.deepEqual(snapshot, {
    id: 1,
    name: 'hero',
    source,
    state: AssetState.PENDING,
    result: null,
    failure: null
  });
  assert.equal(snapshot.source, source);
  assert.ok(Object.isFrozen(snapshot));
  assert.equal(manager.diagnostics.lastOperation.operation, 'register');
  assert.equal(manager.diagnostics.lastOperation.outcome, 'success');
  assert.equal(manager.diagnostics.lastOperation.assetId, handle.id);
});

test('identities follow registration order and reads never change another asset', () => {
  const manager = new AssetManager();
  const firstSource = ['sprite', 1];
  const secondSource = new Map([['audio', 'theme']]);

  const first = manager.register('hero', firstSource);
  const second = manager.register('music', secondSource);

  assert.deepEqual([...manager.assetIds], [1, 2]);
  assert.equal(first.id, 1);
  assert.equal(second.id, 2);

  const firstBefore = manager.getState(first);
  const secondBefore = manager.getState(second);
  for (let read = 0; read < 5; read += 1) {
    const current = manager.getState(first);
    assert.deepEqual(current, firstBefore);
    assert.notEqual(current, firstBefore);
  }
  assert.deepEqual(manager.getState(second), secondBefore);
  assert.equal(manager.getState(2).id, 2);
  assert.equal(manager.diagnostics.lastOperation.operation, 'register');
  assert.equal(manager.diagnostics.lastOperation.assetId, second.id);
});

test('duplicate names reject atomically without consuming an identity', () => {
  const manager = new AssetManager();
  const source = { locator: 'hero.png' };
  const handle = manager.register('hero', source);
  const before = manager.getState(handle);

  assertAssetError(
    () => manager.register(' hero ', { other: true }),
    ASSET_ERROR_CODES.DUPLICATE_ASSET,
    'name'
  );

  assert.deepEqual([...manager.assetIds], [1]);
  assert.deepEqual(manager.getState(handle), before);
  assert.equal(manager.diagnostics.lastFailure.code, ASSET_ERROR_CODES.DUPLICATE_ASSET);
});

test('unknown, malformed and foreign targets reject without changing either manager', () => {
  const manager = new AssetManager();
  const other = new AssetManager();
  const source = { locator: 'hero.png' };
  const handle = manager.register('hero', source);
  const foreign = other.register('hero', { locator: 'other.png' });
  const before = manager.getState(handle);
  const foreignBefore = other.getState(foreign);

  assertAssetError(() => manager.getState(999), ASSET_ERROR_CODES.UNKNOWN_ASSET, 'target');
  assertAssetError(() => manager.getState(null), ASSET_ERROR_CODES.INVALID_TARGET, 'target');
  assertAssetError(() => manager.getState(foreign), ASSET_ERROR_CODES.FOREIGN_ASSET, 'target');

  assert.deepEqual(manager.getState(handle), before);
  assert.deepEqual(other.getState(foreign), foreignBefore);
  assert.deepEqual([...manager.assetIds], [1]);
  assert.deepEqual([...other.assetIds], [1]);
});

test('source references stay opaque and manager metadata stays frozen', () => {
  const manager = new AssetManager();
  const source = { locator: 'mutable.png', tags: ['hero'] };
  const handle = manager.register('hero', source);
  const snapshot = manager.getState(handle);

  source.locator = 'changed.png';
  source.tags.push('enemy');

  assert.equal(snapshot.source, source);
  assert.equal(snapshot.source.locator, 'changed.png');
  assert.deepEqual(snapshot.source.tags, ['hero', 'enemy']);
  assert.equal(manager.getState(handle).source, source);
  assert.ok(Object.isFrozen(snapshot));
  assert.equal(snapshot.state, AssetState.PENDING);
});

test('load requests are immediately observable and do not wait for completion', () => {
  const manager = new AssetManager();
  const first = manager.register('hero', { locator: 'hero.png' });
  const second = manager.register('music', { locator: 'theme.wav' });

  const before = manager.getState(first);
  const returned = manager.requestLoad(first);
  const loading = manager.getState(first);

  assert.equal(returned, manager);
  assert.equal(before.state, AssetState.PENDING);
  assert.equal(loading.state, AssetState.LOADING);
  assert.equal(loading.result, null);
  assert.equal(loading.failure, null);
  assert.deepEqual(manager.getState(first), loading);
  assert.deepEqual(manager.getState(second), {
    id: second.id,
    name: 'music',
    source: { locator: 'theme.wav' },
    state: AssetState.PENDING,
    result: null,
    failure: null
  });
  manager.requestLoad(second);
  assert.equal(manager.getState(second).state, AssetState.LOADING);
});

test('completion records the supplied opaque result without changing earlier snapshots', () => {
  const manager = new AssetManager();
  const handle = manager.register('hero', { locator: 'hero.png' });
  const sink = new FakeAssetSink();
  const pending = manager.getState(handle);
  manager.requestLoad(handle);
  const loading = manager.getState(handle);
  const result = { texture: { width: 32 }, token: Symbol('result') };

  manager.complete(handle, result);
  const loaded = manager.getState(handle);

  assert.equal(loaded.state, AssetState.LOADED);
  assert.equal(loaded.result, result);
  assert.equal(loaded.failure, null);
  assert.equal(loaded.source, pending.source);
  assert.equal(pending.state, AssetState.PENDING);
  assert.equal(loading.state, AssetState.LOADING);
  assert.equal(loading.result, null);
  assert.equal(manager.getState(handle.id).result, result);
  assert.equal(sink.resultCount, 0);
  assert.equal(handle.addEventListener, undefined);
});

test('failed completion records a frozen failure readable only through state', () => {
  const manager = new AssetManager();
  const handle = manager.register('hero', { locator: 'hero.png' });
  manager.requestLoad(handle);
  const before = manager.getState(handle);

  manager.fail(handle, {
    code: 'DECODE_FAILED',
    message: 'Unable to decode sprite',
    field: 'source'
  });
  const failed = manager.getState(handle);

  assert.equal(failed.state, AssetState.FAILED);
  assert.equal(failed.result, null);
  assert.deepEqual(Object.keys(failed.failure), [
    'code',
    'message',
    'phase',
    'field',
    'assetId'
  ]);
  assert.equal(failed.failure.code, 'DECODE_FAILED');
  assert.equal(failed.failure.message, 'Unable to decode sprite');
  assert.equal(failed.failure.phase, 'fail');
  assert.equal(failed.failure.field, 'source');
  assert.equal(failed.failure.assetId, handle.id);
  assert.ok(Object.isFrozen(failed.failure));
  assert.equal(before.state, AssetState.LOADING);
  assert.equal(before.failure, null);
});

test('repeated load requests reject atomically with ALREADY_LOADING', () => {
  const manager = new AssetManager();
  const handle = manager.register('hero', { locator: 'hero.png' });
  manager.requestLoad(handle);
  const loading = manager.getState(handle);

  assertAssetError(
    () => manager.requestLoad(handle),
    ASSET_ERROR_CODES.ALREADY_LOADING,
    'target'
  );

  assert.deepEqual(manager.getState(handle), loading);
  assert.deepEqual([...manager.assetIds], [handle.id]);
  assert.equal(manager.diagnostics.lastOperation.code, ASSET_ERROR_CODES.ALREADY_LOADING);
  assert.equal(manager.diagnostics.lastOperation.phase, 'requestLoad');
});
