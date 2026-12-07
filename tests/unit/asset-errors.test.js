import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ASSET_ERROR_CODES,
  AssetError,
  AssetManager,
  AssetManagerState
} from '../../src/index.js';
import { resolveTarget } from '../../src/asset/AssetValidation.js';

function captureError(operation, expected) {
  let captured = null;
  assert.throws(
    operation,
    (error) => {
      captured = error;
      assert.ok(error instanceof AssetError);
      assert.equal(error.name, 'AssetError');
      assert.equal(error.code, expected.code);
      assert.equal(error.phase, expected.phase);
      assert.equal(error.field, expected.field);
      assert.ok(error.message.length > 0);
      assert.ok(error.details !== null);
      assert.ok(Object.isFrozen(error.details));
      return true;
    }
  );
  return captured;
}

function assertRecordedRejection(manager, operation, error, beforeSequence) {
  const diagnostics = manager.diagnostics;
  assert.deepEqual(Object.keys(diagnostics.lastOperation), [
    'sequence',
    'operation',
    'assetId',
    'outcome',
    'code',
    'phase',
    'field'
  ]);
  assert.equal(diagnostics.lastOperation.sequence, beforeSequence + 1);
  assert.equal(diagnostics.lastOperation.operation, operation);
  assert.equal(diagnostics.lastOperation.outcome, 'rejected');
  assert.equal(diagnostics.lastOperation.code, error.code);
  assert.equal(diagnostics.lastOperation.phase, error.phase);
  assert.equal(diagnostics.lastOperation.field, error.field);
  assert.deepEqual(Object.keys(diagnostics.lastFailure), [
    'code',
    'message',
    'phase',
    'field',
    'assetId'
  ]);
  assert.equal(diagnostics.lastFailure.code, error.code);
  assert.equal(diagnostics.lastFailure.message, error.message);
  assert.equal(diagnostics.lastFailure.phase, error.phase);
  assert.equal(diagnostics.lastFailure.field, error.field);
  assert.ok(Object.isFrozen(diagnostics.lastOperation));
  assert.ok(Object.isFrozen(diagnostics.lastFailure));
}

test('asset rejection codes report exact phase, field, frozen details and diagnostics', () => {
  const manager = new AssetManager();
  const other = new AssetManager();
  const source = { locator: 'hero.png' };
  const handle = manager.register('hero', source);
  const foreign = other.register('hero', { locator: 'other.png' });
  manager.requestLoad(handle);

  const scenarios = [
    {
      operation: 'register',
      expected: { code: ASSET_ERROR_CODES.INVALID_NAME, phase: 'register', field: 'name' },
      run: () => manager.register('   ', source)
    },
    {
      operation: 'register',
      expected: { code: ASSET_ERROR_CODES.INVALID_SOURCE, phase: 'register', field: 'source' },
      run: () => manager.register('bad', [])
    },
    {
      operation: 'register',
      expected: { code: ASSET_ERROR_CODES.DUPLICATE_ASSET, phase: 'register', field: 'name' },
      run: () => manager.register('hero', { locator: 'duplicate.png' })
    },
    {
      operation: 'getState',
      expected: { code: ASSET_ERROR_CODES.INVALID_TARGET, phase: 'getState', field: 'target' },
      run: () => manager.getState({})
    },
    {
      operation: 'getState',
      expected: { code: ASSET_ERROR_CODES.UNKNOWN_ASSET, phase: 'getState', field: 'target' },
      run: () => manager.getState(9999)
    },
    {
      operation: 'getState',
      expected: { code: ASSET_ERROR_CODES.FOREIGN_ASSET, phase: 'getState', field: 'target' },
      run: () => manager.getState(foreign)
    },
    {
      operation: 'requestLoad',
      expected: { code: ASSET_ERROR_CODES.ALREADY_LOADING, phase: 'requestLoad', field: 'target' },
      run: () => manager.requestLoad(handle)
    },
    {
      operation: 'fail',
      expected: { code: ASSET_ERROR_CODES.INVALID_FAILURE, phase: 'fail', field: 'failure' },
      run: () => manager.fail(handle, { code: '', message: 'missing code' })
    }
  ];

  for (const scenario of scenarios) {
    const before = manager.getState(handle);
    const beforeIds = [...manager.assetIds];
    const beforeSequence = manager.diagnostics.lastOperation.sequence;
    const error = captureError(scenario.run, scenario.expected);
    assertRecordedRejection(manager, scenario.operation, error, beforeSequence);
    assert.deepEqual(manager.getState(handle), before);
    assert.deepEqual([...manager.assetIds], beforeIds);
  }
});

test('retired and disposal-destroyed targets resolve to distinct stable codes', () => {
  const managerView = {
    _registry: new Map(),
    _retired: new Map([
      [1, { released: true, destroyed: false }],
      [2, { released: false, destroyed: true }]
    ])
  };

  captureError(() => resolveTarget(1, managerView, 'getState'), {
    code: ASSET_ERROR_CODES.ASSET_RELEASED,
    phase: 'getState',
    field: 'target'
  });
  captureError(() => resolveTarget(2, managerView, 'getState'), {
    code: ASSET_ERROR_CODES.ASSET_DESTROYED,
    phase: 'getState',
    field: 'target'
  });
});

test('manager disposal and invalid lifecycle transitions record stable rejections', () => {
  const disposed = new AssetManager();
  disposed._state = AssetManagerState.DISPOSED;
  const disposedError = captureError(() => disposed.register('late', { locator: 'late.png' }), {
    code: ASSET_ERROR_CODES.MANAGER_DISPOSED,
    phase: 'register',
    field: 'state'
  });
  assertRecordedRejection(disposed, 'register', disposedError, 0);

  const manager = new AssetManager();
  const transitionError = captureError(() => manager.suspend(), {
    code: ASSET_ERROR_CODES.INVALID_TRANSITION,
    phase: 'lifecycle',
    field: 'state'
  });
  assertRecordedRejection(manager, 'lifecycle', transitionError, 0);
});

import { AssetLoaderManager, LoaderKind } from '../../src/index.js';
import { imageLoader } from '../../src/asset/loaders/image.js';

test('016 loader errors expose stable code/phase/field and invalid key rejects atomically', () => {
  const m = new AssetLoaderManager({ capabilities: {} });
  assert.throws(() => m.load('  ', {}, LoaderKind.IMAGE), (e) => {
    assert.equal(e.name, 'AssetError');
    assert.equal(e.code, ASSET_ERROR_CODES.INVALID_KEY);
    assert.equal(e.phase, 'load');
    assert.equal(e.field, 'key');
    assert.ok(Object.isFrozen(e.details));
    return true;
  });
  assert.equal(m.diagnostics.cacheSize, 0);
  assert.equal(m.diagnostics.lastFailure.code, ASSET_ERROR_CODES.INVALID_KEY);

  m.registerAdapter(LoaderKind.IMAGE, imageLoader);
  assert.throws(() => m.setCapabilities(null), (e) => e.code === ASSET_ERROR_CODES.INVALID_ADAPTER && e.phase === 'setCapabilities');
});

test('016 disposed loader manager rejects mutations', () => {
  const m = new AssetLoaderManager({ capabilities: {} });
  m.dispose();
  assert.throws(() => m.registerAdapter(LoaderKind.IMAGE, imageLoader), (e) => e.code === ASSET_ERROR_CODES.MANAGER_DISPOSED);
});
