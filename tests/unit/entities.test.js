import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  Entity,
  EntityError,
  EntityManager,
  EntityState,
  ENTITY_ERROR_CODES
} from '../../src/index.js';

test('creation assigns unique immutable identities in creation order', () => {
  const manager = new EntityManager();
  const first = manager.createEntity();
  const second = manager.createEntity();

  assert.ok(first instanceof Entity);
  assert.equal(first.id, 'e1');
  assert.equal(second.id, 'e2');
  assert.equal(first.state, EntityState.LIVE);
  assert.deepEqual(manager.entityIds, ['e1', 'e2']);
  assert.ok(Object.isFrozen(manager.entityIds));
  assert.equal(manager.getEntity('e2'), second);
  assert.equal(manager.getEntity(first), first);
});

test('destroyed identities are never reused and remain rejected', () => {
  const manager = new EntityManager();
  const first = manager.createEntity();
  manager.createEntity();
  manager.destroyEntity('e1');

  const replacement = manager.createEntity();
  assert.equal(replacement.id, 'e3');
  assert.deepEqual(manager.entityIds, ['e2', 'e3']);

  assert.throws(
    () => manager.getEntity('e1'),
    (error) =>
      error instanceof EntityError &&
      error.code === ENTITY_ERROR_CODES.ENTITY_DESTROYED &&
      error.phase === 'get' &&
      error.field === 'e1'
  );
  assert.throws(
    () => manager.destroyEntity(first),
    (error) => error.code === ENTITY_ERROR_CODES.ENTITY_DESTROYED
  );
  assert.equal(manager.hasEntity('e1'), false);
  assert.equal(manager.hasEntity('missing'), false);
  assert.equal(manager.hasEntity(42), false);
});

test('unknown and invalid targets are rejected with actionable errors', () => {
  const manager = new EntityManager();
  manager.createEntity();

  assert.throws(
    () => manager.getEntity('missing'),
    (error) =>
      error.code === ENTITY_ERROR_CODES.UNKNOWN_ENTITY &&
      error.phase === 'get' &&
      error.field === 'missing'
  );
  assert.throws(
    () => manager.getEntity(42),
    (error) =>
      error.code === ENTITY_ERROR_CODES.INVALID_ENTITY && error.field === 'target'
  );
  assert.equal(manager.entityIds.length, 1);
});

test('entity references from another manager are rejected without changing either registry', () => {
  const firstManager = new EntityManager();
  const secondManager = new EntityManager();
  const foreign = secondManager.createEntity();

  assert.throws(
    () => firstManager.getEntity(foreign),
    (error) =>
      error.code === ENTITY_ERROR_CODES.FOREIGN_ENTITY &&
      error.field === foreign.id
  );
  assert.throws(
    () => firstManager.destroyEntity(foreign),
    (error) => error.code === ENTITY_ERROR_CODES.FOREIGN_ENTITY
  );
  assert.deepEqual(firstManager.entityIds, []);
  assert.deepEqual(secondManager.entityIds, ['e1']);
});
