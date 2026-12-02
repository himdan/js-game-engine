import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  TransformError,
  TransformManager,
  TRANSFORM_ERROR_CODES
} from '../../src/index.js';

const DEFAULT_LOCAL = Object.freeze({
  position: Object.freeze({ x: 0, y: 0 }),
  rotation: 0,
  scale: 1
});

test('invalid values carry stable codes, phases and fields without mutation', () => {
  const manager = new TransformManager();
  manager.register('e1');

  assert.throws(
    () => manager.setPosition('e1', Number.NaN, 2),
    (error) =>
      error instanceof TransformError &&
      error.code === TRANSFORM_ERROR_CODES.INVALID_POSITION &&
      error.phase === 'setPosition' &&
      error.field === 'x' &&
      error.details.entityId === 'e1'
  );
  assert.throws(
    () => manager.setPosition('e1', 1, Infinity),
    (error) => error.code === TRANSFORM_ERROR_CODES.INVALID_POSITION && error.field === 'y'
  );
  assert.throws(
    () => manager.setRotation('e1', '1'),
    (error) => error.code === TRANSFORM_ERROR_CODES.INVALID_ROTATION && error.field === 'rotation'
  );
  assert.throws(
    () => manager.setScale('e1', 0),
    (error) => error.code === TRANSFORM_ERROR_CODES.INVALID_SCALE && error.field === 'scale'
  );

  assert.deepEqual(manager.getLocal('e1'), DEFAULT_LOCAL);
  assert.deepEqual(Object.keys(manager.diagnostics.lastOperation), [
    'sequence',
    'operation',
    'entityId',
    'parentId',
    'outcome',
    'code',
    'phase',
    'field'
  ]);
  assert.equal(manager.diagnostics.lastOperation.outcome, 'rejected');
  assert.equal(manager.diagnostics.lastOperation.code, TRANSFORM_ERROR_CODES.INVALID_SCALE);
  assert.equal(manager.diagnostics.lastOperation.phase, 'setScale');
  assert.equal(manager.diagnostics.lastOperation.field, 'scale');
  assert.deepEqual(Object.keys(manager.diagnostics.lastFailure), [
    'code',
    'message',
    'phase',
    'field',
    'entityId',
    'parentId'
  ]);
  assert.equal(manager.diagnostics.lastFailure.entityId, 'e1');
  assert.equal(manager.diagnostics.lastFailure.parentId, null);
});

test('validation priority favors field errors over target and parent errors', () => {
  const manager = new TransformManager();
  manager.register('e1');

  assert.throws(
    () => manager.setPosition({}, Number.NaN, 1),
    (error) => error.code === TRANSFORM_ERROR_CODES.INVALID_POSITION && error.field === 'x'
  );
  assert.throws(
    () => manager.setParent({}, {}),
    (error) => error.code === TRANSFORM_ERROR_CODES.INVALID_ENTITY && error.field === 'parentId'
  );
  assert.throws(
    () => manager.getLocal(42),
    (error) => error.code === TRANSFORM_ERROR_CODES.INVALID_ENTITY && error.field === 'target'
  );
  assert.throws(
    () => manager.getLocal('missing'),
    (error) => error.code === TRANSFORM_ERROR_CODES.UNKNOWN_TRANSFORM && error.field === 'target'
  );
  assert.throws(
    () => manager.clearParent('missing'),
    (error) =>
      error.code === TRANSFORM_ERROR_CODES.UNKNOWN_TRANSFORM &&
      error.phase === 'clearParent' &&
      error.field === 'target'
  );

  assert.deepEqual(manager.transformIds, ['e1']);
  assert.equal(manager.getParent('e1'), null);
});

test('duplicates, destroyed identities, cycles and foreign links reject atomically', () => {
  const manager = new TransformManager();
  const other = new TransformManager();
  const foreign = other.register('e9');
  manager.register('e1');
  manager.register('e2');
  manager.register('e3');
  manager.setParent('e2', 'e1');
  manager.setParent('e3', 'e2');

  assert.throws(
    () => manager.register('e1'),
    (error) => error.code === TRANSFORM_ERROR_CODES.DUPLICATE_TRANSFORM && error.field === 'target'
  );
  assert.throws(
    () => manager.setParent('e1', foreign),
    (error) => error.code === TRANSFORM_ERROR_CODES.FOREIGN_TRANSFORM && error.field === 'parentId'
  );
  assert.throws(
    () => manager.setParent('e1', 'e3'),
    (error) => error.code === TRANSFORM_ERROR_CODES.CYCLE_DETECTED && error.field === 'parentId'
  );

  manager.onEntityDestroyed('e1');
  assert.throws(
    () => manager.getLocal('e1'),
    (error) => error.code === TRANSFORM_ERROR_CODES.TRANSFORM_DESTROYED && error.field === 'target'
  );
  assert.deepEqual(manager.getLocal('e2'), DEFAULT_LOCAL);
  assert.deepEqual(other.getLocal(foreign), DEFAULT_LOCAL);
  assert.deepEqual(manager.diagnostics.rootIds, ['e2']);
});

test('rejected reads are recorded while hasTransform stays silent', () => {
  const manager = new TransformManager();
  manager.register('e1');
  const before = manager.diagnostics.lastOperation.sequence;

  assert.equal(manager.hasTransform('missing'), false);
  assert.equal(manager.diagnostics.lastOperation.sequence, before);
  assert.throws(
    () => manager.getWorld('missing'),
    (error) => error.code === TRANSFORM_ERROR_CODES.UNKNOWN_TRANSFORM && error.phase === 'getWorld'
  );
  assert.equal(manager.diagnostics.lastOperation.sequence, before + 1);
  assert.equal(manager.diagnostics.lastOperation.operation, 'getWorld');
  assert.equal(manager.diagnostics.lastOperation.outcome, 'rejected');
});
