import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EntityError,
  EntityManager,
  EntityManagerState
} from '../../src/index.js';

test('manager-scoped identities stay isolated across managers and lifecycle changes', () => {
  const first = new EntityManager();
  const second = new EntityManager();
  const firstEntity = first.createEntity();
  const secondEntity = second.createEntity();

  assert.equal(firstEntity.id, secondEntity.id);
  assert.equal(first.getEntity(firstEntity), firstEntity);
  assert.equal(second.getEntity(secondEntity), secondEntity);
  assert.throws(
    () => first.getEntity(secondEntity),
    (error) => error instanceof EntityError && error.code === 'FOREIGN_ENTITY'
  );

  first.attach();
  first.suspend();
  assert.equal(first.state, EntityManagerState.SUSPENDED);
  assert.equal(first.getEntity(firstEntity), firstEntity);
  first.resume();
  assert.equal(first.state, EntityManagerState.ACTIVE);
  assert.deepEqual(first.entityIds, ['e1']);
  assert.deepEqual(second.entityIds, ['e1']);
});

test('lifecycle operations leave entity identity data unchanged', () => {
  const manager = new EntityManager();
  const entity = manager.createEntity();
  manager.attachComponent(entity.id, 'position', { x: 1, y: 2 });

  manager.attach();
  manager.suspend();
  manager.resume();

  assert.equal(manager.getEntity('e1'), entity);
  assert.deepEqual(entity.componentNames, ['position']);
  assert.deepEqual(manager.getComponent('e1', 'position'), { x: 1, y: 2 });
  assert.deepEqual(manager.entityIds, ['e1']);
});
