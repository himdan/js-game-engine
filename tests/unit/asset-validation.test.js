import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ASSET_ERROR_CODES, AssetManager } from '../../src/index.js';
import {
  resolveTarget,
  validateFailure,
  validateName,
  validateSource
} from '../../src/asset/AssetValidation.js';

function captureError(operation, code, field) {
  assert.throws(
    operation,
    (error) => {
      assert.equal(error.code, code);
      assert.equal(error.field, field);
      assert.ok(error.message.length > 0);
      assert.ok(Object.isFrozen(error.details));
      return true;
    }
  );
}

test('names reject blank, missing and non-string values before normalization', () => {
  for (const name of ['', '   ', '\n\t', null, undefined, 12, {}, []]) {
    captureError(
      () => validateName(name, 'register'),
      ASSET_ERROR_CODES.INVALID_NAME,
      'name'
    );
  }
  assert.equal(validateName('  hero  ', 'register'), 'hero');
});

test('sources reject missing and empty containers but keep opaque values', () => {
  for (const source of [
    undefined,
    null,
    '',
    '   ',
    [],
    new Map(),
    new Set(),
    {},
    Object.create(null)
  ]) {
    captureError(
      () => validateSource(source, 'register'),
      ASSET_ERROR_CODES.INVALID_SOURCE,
      'source'
    );
  }

  const accepted = [
    0,
    false,
    Symbol('source'),
    () => 'loader',
    new Date(0),
    ['hero.png'],
    new Map([['key', 'value']]),
    new Set([1]),
    { locator: 'hero.png' }
  ];
  for (const source of accepted) {
    assert.equal(validateSource(source, 'register'), source);
  }
});

test('target validation distinguishes malformed, unknown, foreign, released and destroyed', () => {
  const manager = new AssetManager();
  const other = new AssetManager();
  const handle = manager.register('hero', { locator: 'hero.png' });
  const foreign = other.register('hero', { locator: 'other.png' });
  const retiredView = {
    _registry: new Map([[handle.id, { id: handle.id }]]),
    _retired: new Map([[3, { released: true }], [4, { destroyed: true }]])
  };

  assert.equal(resolveTarget(handle, manager, 'getState').id, handle.id);
  captureError(
    () => resolveTarget(null, manager, 'getState'),
    ASSET_ERROR_CODES.INVALID_TARGET,
    'target'
  );
  captureError(
    () => resolveTarget(99, manager, 'getState'),
    ASSET_ERROR_CODES.UNKNOWN_ASSET,
    'target'
  );
  captureError(
    () => resolveTarget(foreign, manager, 'getState'),
    ASSET_ERROR_CODES.FOREIGN_ASSET,
    'target'
  );
  captureError(
    () => resolveTarget(3, retiredView, 'getState'),
    ASSET_ERROR_CODES.ASSET_RELEASED,
    'target'
  );
  captureError(
    () => resolveTarget(4, retiredView, 'getState'),
    ASSET_ERROR_CODES.ASSET_DESTROYED,
    'target'
  );
});

test('failure validation requires a non-empty code and message', () => {
  for (const failure of [
    '',
    '   ',
    null,
    undefined,
    42,
    [],
    { code: '', message: 'missing code' },
    { code: 'CODE', message: '   ' },
    { code: 'CODE', message: 'ok', field: '' }
  ]) {
    captureError(
      () => validateFailure(failure, 'fail', { assetId: 1 }),
      ASSET_ERROR_CODES.INVALID_FAILURE,
      'failure'
    );
  }

  const fromText = validateFailure('A load failed', 'fail', { assetId: 1 });
  assert.equal(fromText.code, 'FAILURE');
  assert.equal(fromText.message, 'A load failed');
  assert.equal(fromText.phase, 'fail');
  assert.equal(fromText.field, null);
  assert.equal(fromText.assetId, 1);
  assert.ok(Object.isFrozen(fromText));

  const fromObject = validateFailure(
    { code: 'DECODE_FAILED', message: 'Bad data', field: 'source' },
    'fail',
    { assetId: 2 }
  );
  assert.equal(fromObject.code, 'DECODE_FAILED');
  assert.equal(fromObject.message, 'Bad data');
  assert.equal(fromObject.field, 'source');
  assert.equal(fromObject.assetId, 2);
});

test('invalid lifecycle transitions reject before changing manager state', () => {
  const manager = new AssetManager();
  assert.equal(manager.state, 'DETACHED');
  captureError(
    () => manager.suspend(),
    ASSET_ERROR_CODES.INVALID_TRANSITION,
    'state'
  );
  captureError(
    () => manager.resume(),
    ASSET_ERROR_CODES.INVALID_TRANSITION,
    'state'
  );
  assert.equal(manager.state, 'DETACHED');
});
