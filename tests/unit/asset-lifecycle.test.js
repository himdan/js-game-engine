import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ASSET_ERROR_CODES,
  AssetManager,
  AssetManagerState,
  AssetState
} from '../../src/index.js';

function assertAssetError(operation, code, field = 'target') {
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

test('release retires assets from every state and clears held data', () => {
  const scenarios = [
    {
      label: 'pending',
      setup: () => null
    },
    {
      label: 'loading',
      setup: (manager, handle) => {
        manager.requestLoad(handle);
        return null;
      }
    },
    {
      label: 'loaded',
      setup: (manager, handle) => {
        const result = { texture: { width: 32 } };
        manager.requestLoad(handle);
        manager.complete(handle, result);
        return result;
      }
    },
    {
      label: 'failed',
      setup: (manager, handle) => {
        manager.requestLoad(handle);
        manager.fail(handle, {
          code: 'DECODE_FAILED',
          message: 'Unable to decode'
        });
        return null;
      }
    }
  ];

  for (const scenario of scenarios) {
    const manager = new AssetManager();
    const source = { locator: `${scenario.label}.png` };
    const handle = manager.register(scenario.label, source);
    const expectedResult = scenario.setup(manager, handle);
    const before = manager.getState(handle);
    const beforeSequence = manager.diagnostics.lastOperation?.sequence ?? 0;

    assert.equal(manager.release(handle), manager);

    assert.deepEqual([...manager.assetIds], []);
    assert.equal(manager.hasAsset(handle), false);
    assert.equal(manager.hasAsset(handle.id), false);
    assert.equal(before.result, expectedResult);
    assert.equal(Object.isFrozen(before), true);

    const diagnostics = manager.diagnostics;
    assert.equal(diagnostics.state, AssetManagerState.DETACHED);
    assert.equal(diagnostics.assetCount, 0);
    assert.deepEqual([...diagnostics.assetIds], []);
    assert.equal(diagnostics.lastOperation.operation, 'release');
    assert.equal(diagnostics.lastOperation.outcome, 'success');
    assert.equal(diagnostics.lastOperation.assetId, handle.id);
    assert.equal(diagnostics.lastOperation.sequence, beforeSequence + 1);

    assertAssetError(
      () => manager.getState(handle),
      ASSET_ERROR_CODES.ASSET_RELEASED
    );
    assertAssetError(
      () => manager.release(handle),
      ASSET_ERROR_CODES.ASSET_RELEASED
    );
  }
});

test('late completions for released, unknown and settled assets are ignored', () => {
  const manager = new AssetManager();
  const released = manager.register('released', { locator: 'released.png' });
  const loaded = manager.register('loaded', { locator: 'loaded.png' });
  const failed = manager.register('failed', { locator: 'failed.png' });
  manager.requestLoad(released);
  manager.release(released);

  const result = { value: 42 };
  manager.requestLoad(loaded);
  manager.complete(loaded, result);
  manager.requestLoad(failed);
  manager.fail(failed, { code: 'BAD_DATA', message: 'Invalid data' });

  const loadedBefore = manager.getState(loaded);
  const failedBefore = manager.getState(failed);
  const beforeSequence = manager.diagnostics.lastOperation.sequence;

  assert.equal(manager.complete(released, { late: true }), manager);
  assert.equal(manager.fail(released, 'late failure'), manager);
  assert.equal(manager.complete(9999, { late: true }), manager);
  assert.equal(manager.complete(loaded, { late: true }), manager);
  assert.equal(manager.fail(failed, 'late failure'), manager);

  assert.equal(manager.diagnostics.lastOperation.sequence, beforeSequence);
  assert.deepEqual([...manager.assetIds], [loaded.id, failed.id]);
  assertAssetError(
    () => manager.getState(released),
    ASSET_ERROR_CODES.ASSET_RELEASED
  );
  assert.deepEqual(manager.getState(loaded), loadedBefore);
  assert.deepEqual(manager.getState(failed), failedBefore);
  assert.equal(manager.getState(loaded).result, result);
  assert.equal(manager.getState(failed).state, AssetState.FAILED);
});

test('released identities are not reused and released names may be registered again', () => {
  const manager = new AssetManager();
  const first = manager.register('hero', { locator: 'first.png' });
  manager.release(first);

  const second = manager.register('hero', { locator: 'second.png' });

  assert.equal(first.id, 1);
  assert.equal(second.id, 2);
  assert.equal(manager.getState(second).name, 'hero');
  assert.equal(manager.getState(second).state, AssetState.PENDING);
  assert.deepEqual([...manager.assetIds], [second.id]);
  assertAssetError(
    () => manager.getState(first),
    ASSET_ERROR_CODES.ASSET_RELEASED
  );
});

test('disposal clears mixed states, stays readable and is idempotent', () => {
  const manager = new AssetManager();
  const pending = manager.register('pending', { locator: 'pending.png' });
  const loading = manager.register('loading', { locator: 'loading.png' });
  const loaded = manager.register('loaded', { locator: 'loaded.png' });
  const failed = manager.register('failed', { locator: 'failed.png' });
  manager.requestLoad(loading);
  manager.requestLoad(loaded);
  manager.complete(loaded, { texture: 'result' });
  manager.requestLoad(failed);
  manager.fail(failed, { code: 'BAD_DATA', message: 'Invalid data' });

  const snapshots = [
    manager.getState(pending),
    manager.getState(loading),
    manager.getState(loaded),
    manager.getState(failed)
  ];
  const beforeSequence = manager.diagnostics.lastOperation.sequence;
  assert.ok(beforeSequence > 0);

  assert.equal(manager.dispose(), manager);
  assert.equal(manager.state, AssetManagerState.DISPOSED);
  assert.deepEqual([...manager.assetIds], []);

  const diagnostics = manager.diagnostics;
  assert.equal(diagnostics.state, AssetManagerState.DISPOSED);
  assert.equal(diagnostics.assetCount, 0);
  assert.deepEqual([...diagnostics.assetIds], []);
  assert.equal(diagnostics.lastOperation.operation, 'dispose');
  assert.equal(diagnostics.lastOperation.outcome, 'success');
  assert.equal(diagnostics.lastOperation.sequence, beforeSequence + 1);

  for (const handle of [pending, loading, loaded, failed]) {
    assertAssetError(
      () => manager.getState(handle),
      ASSET_ERROR_CODES.ASSET_DESTROYED
    );
  }
  for (const snapshot of snapshots) {
    assert.ok(Object.isFrozen(snapshot));
  }
  assert.equal(snapshots[2].result.texture, 'result');
  assert.equal(snapshots[3].failure.code, 'BAD_DATA');

  assertAssetError(
    () => manager.complete(loaded, { late: true }),
    ASSET_ERROR_CODES.MANAGER_DISPOSED,
    'state'
  );
  assertAssetError(
    () => manager.fail(failed, 'late failure'),
    ASSET_ERROR_CODES.MANAGER_DISPOSED,
    'state'
  );
  assertAssetError(
    () => manager.requestLoad(pending),
    ASSET_ERROR_CODES.MANAGER_DISPOSED,
    'state'
  );
  assertAssetError(
    () => manager.release(loading),
    ASSET_ERROR_CODES.MANAGER_DISPOSED,
    'state'
  );
  assertAssetError(
    () => manager.register('late', { locator: 'late.png' }),
    ASSET_ERROR_CODES.MANAGER_DISPOSED,
    'state'
  );

  const beforeRepeat = manager.diagnostics;
  assert.equal(manager.dispose(), manager);
  assert.equal(manager.diagnostics, beforeRepeat);
  assert.equal(
    manager.diagnostics.lastOperation.sequence,
    beforeRepeat.lastOperation.sequence
  );
  assert.notEqual(manager.diagnostics.lastOperation.operation, 'dispose');

  const fresh = new AssetManager();
  assert.equal(fresh.state, AssetManagerState.DETACHED);
  assert.deepEqual([...fresh.assetIds], []);
  assert.equal(fresh.register('fresh', { locator: 'fresh.png' }).id, 1);
});
