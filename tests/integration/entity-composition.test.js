import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Entity, EntityError, EntityManager } from '../../src/index.js';
import { FakeComponent } from '../fakes/FakeComponent.js';

test('composition changes on one entity never affect another', () => {
  const log = [];
  const sequence = { value: 0 };
  const manager = new EntityManager();
  const left = manager.createEntity();
  const right = manager.createEntity();
  const leftPosition = new FakeComponent('left-position', { log, sequence });
  const rightPosition = new FakeComponent('right-position', { log, sequence });

  leftPosition.attach(left.id, 'position');
  rightPosition.attach(right.id, 'position');
  manager.attachComponent(left, 'position', leftPosition);
  manager.attachComponent(right, 'position', rightPosition);
  manager.attachComponent(left, 'health', { value: 5 });
  manager.attachComponent(left, 'position', { x: 9 });

  assert.equal(manager.getComponent(left, 'position').x, 9);
  assert.equal(manager.getComponent(right, 'position'), rightPosition);
  assert.deepEqual(right.componentNames, ['position']);
  assert.deepEqual(left.componentNames, ['position', 'health']);
  assert.deepEqual(
    leftPosition.calls.map((entry) => entry.action),
    ['attach', 'release']
  );
  assert.deepEqual(
    rightPosition.calls.map((entry) => entry.action),
    ['attach']
  );
  assert.equal(leftPosition.calls[1].reason, 'replace');
});

test('entity read surface rejects absent components and exposes a frozen snapshot', () => {
  const manager = new EntityManager();
  const entity = manager.createEntity();
  manager.attachComponent(entity, 'health', { value: 3 });

  const names = entity.componentNames;
  assert.ok(Object.isFrozen(names));
  assert.throws(
    () => entity.getComponent('missing'),
    (error) =>
      error instanceof EntityError && error.code === 'UNKNOWN_COMPONENT'
  );
  assert.ok(entity instanceof Entity);
});
