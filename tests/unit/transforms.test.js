import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  Transform,
  TransformError,
  TransformManager,
  TransformState,
  TRANSFORM_ERROR_CODES
} from '../../src/index.js';

const DEFAULT_LOCAL = Object.freeze({
  position: Object.freeze({ x: 0, y: 0 }),
  rotation: 0,
  scale: 1
});

test('registration exposes immutable identity, aliases and deterministic defaults', () => {
  const manager = new TransformManager();
  const transform = manager.register('e1');

  assert.ok(transform instanceof Transform);
  assert.equal(transform.id, 'e1');
  assert.equal(transform.entityId, 'e1');
  assert.equal(transform.state, TransformState.LIVE);
  assert.deepEqual(manager.transformIds, ['e1']);
  assert.ok(Object.isFrozen(manager.transformIds));
  assert.deepEqual(manager.getLocal(transform), DEFAULT_LOCAL);
  assert.deepEqual(Object.keys(manager.getLocal('e1')), ['position', 'rotation', 'scale']);
  assert.equal(manager.hasTransform('e1'), true);
  assert.equal(manager.hasTransform(transform), true);
  assert.equal(manager.hasTransform('missing'), false);
  assert.equal(manager.hasTransform(42), false);

  assert.throws(() => {
    transform.id = 'changed';
  }, TypeError);
  assert.throws(() => {
    transform.entityId = 'changed';
  }, TypeError);
});

test('setters replace only their own field and earlier snapshots stay frozen', () => {
  const manager = new TransformManager();
  manager.register('e1');
  manager.register('e2');

  assert.equal(manager.setPosition('e1', 3, 4), manager);
  assert.equal(manager.setRotation('e1', Math.PI / 2), manager);
  assert.equal(manager.setScale('e1', 2), manager);

  const first = manager.getLocal('e1');
  assert.deepEqual(first, {
    position: { x: 3, y: 4 },
    rotation: Math.PI / 2,
    scale: 2
  });
  assert.ok(Object.isFrozen(first));
  assert.ok(Object.isFrozen(first.position));
  assert.deepEqual(manager.getLocal('e2'), DEFAULT_LOCAL);

  manager.setPosition('e1', 5, 6);
  assert.deepEqual(first, { position: { x: 3, y: 4 }, rotation: Math.PI / 2, scale: 2 });
  const second = manager.getLocal('e1');
  assert.deepEqual(second.position, { x: 5, y: 6 });

  manager.setRotation('e1', 0);
  assert.deepEqual(manager.getLocal('e1').position, { x: 5, y: 6 });
  assert.equal(manager.getLocal('e1').scale, 2);

  manager.setScale('e1', -3);
  assert.deepEqual(manager.getLocal('e1'), {
    position: { x: 5, y: 6 },
    rotation: 0,
    scale: -3
  });
});

test('duplicate registration is rejected without changing the registry', () => {
  const manager = new TransformManager();
  manager.register('e1');

  assert.throws(
    () => manager.register('e1'),
    (error) =>
      error instanceof TransformError &&
      error.code === TRANSFORM_ERROR_CODES.DUPLICATE_TRANSFORM &&
      error.phase === 'register' &&
      error.field === 'target' &&
      error.details.entityId === 'e1'
  );
  assert.deepEqual(manager.transformIds, ['e1']);

  manager.onEntityDestroyed('e1');
  assert.throws(
    () => manager.register('e1'),
    (error) => error.code === TRANSFORM_ERROR_CODES.DUPLICATE_TRANSFORM
  );
  assert.deepEqual(manager.transformIds, []);
});

test('unknown, destroyed and foreign targets are rejected with stable fields', () => {
  const manager = new TransformManager();
  manager.register('e1');
  manager.register('e2');
  manager.onEntityDestroyed('e2');
  const foreign = new TransformManager().register('e9');

  assert.throws(
    () => manager.getLocal('missing'),
    (error) =>
      error.code === TRANSFORM_ERROR_CODES.UNKNOWN_TRANSFORM &&
      error.phase === 'getLocal' &&
      error.field === 'target' &&
      error.details.entityId === 'missing'
  );
  assert.throws(
    () => manager.getLocal('e2'),
    (error) =>
      error.code === TRANSFORM_ERROR_CODES.TRANSFORM_DESTROYED &&
      error.phase === 'getLocal' &&
      error.field === 'target'
  );
  assert.throws(
    () => manager.getLocal(foreign),
    (error) =>
      error.code === TRANSFORM_ERROR_CODES.FOREIGN_TRANSFORM &&
      error.phase === 'getLocal' &&
      error.field === 'target'
  );
  assert.throws(
    () => manager.getLocal(null),
    (error) =>
      error.code === TRANSFORM_ERROR_CODES.INVALID_ENTITY &&
      error.phase === 'getLocal' &&
      error.field === 'target'
  );
  assert.deepEqual(manager.transformIds, ['e1']);
  assert.equal(manager.hasTransform(foreign), false);
});

test('separate managers keep registries and local values isolated', () => {
  const first = new TransformManager();
  const second = new TransformManager();
  const one = first.register('e1');
  const two = second.register('e1');

  first.setPosition(one, 10, 20);
  assert.deepEqual(second.getLocal(two), DEFAULT_LOCAL);
  assert.deepEqual(first.transformIds, ['e1']);
  assert.deepEqual(second.transformIds, ['e1']);
  assert.equal(second.hasTransform(one), false);
});
