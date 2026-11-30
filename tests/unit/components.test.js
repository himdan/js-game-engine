import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EntityError,
  EntityManager,
  ENTITY_ERROR_CODES
} from '../../src/index.js';

test('named components attach, read back and list in attachment order', () => {
  const manager = new EntityManager();
  const entity = manager.createEntity();

  assert.equal(
    manager.attachComponent(entity, 'position', { x: 0 }),
    manager
  );
  manager.attachComponent(entity, 'health', { value: 10 });

  assert.deepEqual(manager.getComponent(entity, 'position'), { x: 0 });
  assert.deepEqual(manager.getComponent(entity, 'health'), { value: 10 });
  assert.deepEqual(entity.componentNames, ['position', 'health']);
  assert.ok(Object.isFrozen(entity.componentNames));
  assert.deepEqual(entity.getComponent('health'), { value: 10 });
});

test('replacement installs the new value and releases the old one exactly once', () => {
  const manager = new EntityManager();
  const entity = manager.createEntity();
  const releases = [];
  const oldValue = {
    release(context) {
      releases.push(context);
    }
  };
  const newValue = { x: 5 };

  manager.attachComponent(entity, 'position', oldValue);
  manager.attachComponent(entity, 'position', newValue);

  assert.deepEqual(manager.getComponent(entity, 'position'), newValue);
  assert.deepEqual(entity.componentNames, ['position']);
  assert.deepEqual(releases, [
    Object.freeze({
      entityId: 'e1',
      componentName: 'position',
      reason: 'replace'
    })
  ]);
  assert.ok(Object.isFrozen(releases[0]));
});

test('removal releases once and absent reads and removals are rejected', () => {
  const manager = new EntityManager();
  const entity = manager.createEntity();
  const releases = [];
  const value = {
    dispose(context) {
      releases.push({ ...context, callback: 'dispose' });
    }
  };
  manager.attachComponent(entity, 'health', value);
  manager.removeComponent(entity, 'health');

  assert.deepEqual(releases, [
    {
      entityId: 'e1',
      componentName: 'health',
      reason: 'remove',
      callback: 'dispose'
    }
  ]);
  assert.throws(
    () => manager.getComponent(entity, 'health'),
    (error) =>
      error instanceof EntityError &&
      error.code === ENTITY_ERROR_CODES.UNKNOWN_COMPONENT &&
      error.field === 'health'
  );
  assert.throws(
    () => manager.removeComponent(entity, 'health'),
    (error) => error.code === ENTITY_ERROR_CODES.UNKNOWN_COMPONENT
  );
});

test('invalid names and values are rejected without changing composition', () => {
  const manager = new EntityManager();
  const entity = manager.createEntity();
  manager.attachComponent(entity, 'position', { x: 1 });

  for (const name of ['', '   ', 42, undefined]) {
    assert.throws(
      () => manager.attachComponent(entity, name, { x: 2 }),
      (error) =>
        error.code === ENTITY_ERROR_CODES.INVALID_COMPONENT_NAME &&
        error.field === 'componentName'
    );
  }
  for (const value of [null, undefined, 7, 'value', true, () => {}]) {
    assert.throws(
      () => manager.attachComponent(entity, 'velocity', value),
      (error) =>
        error.code === ENTITY_ERROR_CODES.INVALID_COMPONENT_DATA &&
        error.field === 'value'
    );
  }
  assert.deepEqual(entity.componentNames, ['position']);
  assert.deepEqual(manager.getComponent(entity, 'position'), { x: 1 });
});
