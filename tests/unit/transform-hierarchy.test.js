import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  TransformError,
  TransformManager,
  TRANSFORM_ERROR_CODES
} from '../../src/index.js';

function hierarchy() {
  const manager = new TransformManager();
  for (const id of ['e1', 'e2', 'e3', 'e4']) {
    manager.register(id);
    manager.setPosition(id, Number(id.slice(1)), 0);
  }
  return manager;
}

function ids(transforms) {
  return transforms.map((transform) => transform.id);
}

test('parent assignment, replacement and detach preserve local values', () => {
  const manager = hierarchy();
  const before = manager.getLocal('e2');

  assert.equal(manager.setParent('e2', 'e1'), manager);
  assert.equal(manager.getParent('e2').id, 'e1');
  assert.deepEqual(manager.getLocal('e2'), before);

  assert.equal(manager.setParent('e2', 'e4'), manager);
  assert.equal(manager.getParent('e2').id, 'e4');
  assert.deepEqual(ids(manager.getChildren('e1')), []);
  assert.deepEqual(ids(manager.getChildren('e4')), ['e2']);
  assert.deepEqual(manager.getLocal('e2'), before);

  assert.equal(manager.clearParent('e2'), manager);
  assert.equal(manager.getParent('e2'), null);
  assert.deepEqual(ids(manager.getChildren('e4')), []);
  assert.deepEqual(manager.getLocal('e2'), before);
});

test('children are ordered by registration rather than parent assignment order', () => {
  const manager = hierarchy();

  manager.setParent('e4', 'e1');
  manager.setParent('e3', 'e1');
  manager.setParent('e2', 'e1');

  const children = manager.getChildren('e1');
  assert.deepEqual(ids(children), ['e2', 'e3', 'e4']);
  assert.ok(Object.isFrozen(children));
  assert.deepEqual(
    manager.diagnostics.relationships.find((entry) => entry.entityId === 'e1').children,
    ['e2', 'e3', 'e4']
  );
});

test('self-parenting and descendant parenting are rejected atomically', () => {
  const manager = hierarchy();
  manager.setParent('e2', 'e1');
  manager.setParent('e3', 'e2');

  assert.throws(
    () => manager.setParent('e1', 'e1'),
    (error) =>
      error instanceof TransformError &&
      error.code === TRANSFORM_ERROR_CODES.CYCLE_DETECTED &&
      error.phase === 'setParent' &&
      error.field === 'parentId' &&
      error.details.parentId === 'e1'
  );
  assert.throws(
    () => manager.setParent('e1', 'e3'),
    (error) => error.code === TRANSFORM_ERROR_CODES.CYCLE_DETECTED
  );

  assert.equal(manager.getParent('e1'), null);
  assert.equal(manager.getParent('e2').id, 'e1');
  assert.equal(manager.getParent('e3').id, 'e2');
  assert.deepEqual(ids(manager.getChildren('e1')), ['e2']);
  assert.deepEqual(ids(manager.getChildren('e2')), ['e3']);
});

test('foreign parents are rejected without modifying either manager', () => {
  const manager = hierarchy();
  const other = new TransformManager();
  const foreign = other.register('e9');

  assert.throws(
    () => manager.setParent('e2', foreign),
    (error) =>
      error.code === TRANSFORM_ERROR_CODES.FOREIGN_TRANSFORM &&
      error.phase === 'setParent' &&
      error.field === 'parentId'
  );
  assert.throws(
    () => manager.setParent('e2', {}),
    (error) =>
      error.code === TRANSFORM_ERROR_CODES.INVALID_ENTITY && error.field === 'parentId'
  );

  assert.equal(manager.getParent('e2'), null);
  assert.deepEqual(ids(manager.getChildren('e1')), []);
  assert.deepEqual(other.transformIds, ['e9']);
  assert.equal(other.getParent(foreign), null);
});
