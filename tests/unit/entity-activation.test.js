import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EntityManager, ENTITY_ERROR_CODES } from '../../src/index.js';

function assertEntityError(fn, code, field) {
  assert.throws(fn, (error) => {
    assert.equal(error.name, 'EntityError');
    assert.equal(error.code, code);
    if (field !== undefined) assert.equal(error.field, field);
    return true;
  });
}

test('entities default active and snapshots expose frozen active field', () => {
  const manager = new EntityManager();
  const entity = manager.createEntity();
  const state = manager.getState(entity);
  assert.equal(state.active, true);
  assert.equal(manager.isActive(entity), true);
  assert.ok(Object.isFrozen(state));
  assert.ok(Object.isFrozen(state.componentNames));
  assert.equal(state.id, entity.id);
  assert.equal(state.state, entity.state);
});

test('setActive toggles state, is idempotent, and preserves other entity state', () => {
  const manager = new EntityManager();
  const entity = manager.createEntity();
  manager.attachComponent(entity, 'position', { x: 1 });
  const before = manager.getState(entity);
  const deactivated = manager.setActive(entity, false);
  assert.equal(deactivated.active, false);
  assert.equal(manager.isActive(entity), false);
  assert.deepEqual(manager.getComponent(entity, 'position'), { x: 1 });
  assert.deepEqual(manager.getState(entity).componentNames, before.componentNames);

  const again = manager.setActive(entity, false);
  assert.equal(again.active, false);
  assert.equal(manager.isActive(entity), false);

  const reactivated = manager.setActive(entity.id, true);
  assert.equal(reactivated.active, true);
  assert.equal(manager.isActive(entity.id), true);
  assert.deepEqual(manager.getComponent(entity, 'position'), { x: 1 });
});

test('setActive rejects non-boolean values atomically', () => {
  const manager = new EntityManager();
  const entity = manager.createEntity();
  assertEntityError(() => manager.setActive(entity, 1), ENTITY_ERROR_CODES.INVALID_ACTIVE_VALUE, 'active');
  assertEntityError(() => manager.setActive(entity, 'true'), ENTITY_ERROR_CODES.INVALID_ACTIVE_VALUE, 'active');
  assertEntityError(() => manager.setActive(entity, null), ENTITY_ERROR_CODES.INVALID_ACTIVE_VALUE, 'active');
  assert.equal(manager.isActive(entity), true);
  assert.equal(manager.getState(entity).active, true);
});

test('activation rejects invalid, unknown, destroyed, and foreign targets', () => {
  const manager = new EntityManager();
  const other = new EntityManager();
  const entity = manager.createEntity();
  const foreign = other.createEntity();

  assertEntityError(() => manager.setActive('', true), ENTITY_ERROR_CODES.INVALID_TARGET, 'target');
  assertEntityError(() => manager.isActive({}), ENTITY_ERROR_CODES.INVALID_TARGET, 'target');
  assertEntityError(() => manager.getState(null), ENTITY_ERROR_CODES.INVALID_TARGET, 'target');
  assertEntityError(() => manager.setActive('e999', false), ENTITY_ERROR_CODES.UNKNOWN_ENTITY, 'e999');
  assertEntityError(() => manager.isActive(foreign), ENTITY_ERROR_CODES.FOREIGN_ENTITY, foreign.id);

  manager.destroyEntity(entity);
  assertEntityError(() => manager.setActive(entity, true), ENTITY_ERROR_CODES.ENTITY_DESTROYED, entity.id);
  assertEntityError(() => manager.isActive(entity.id), ENTITY_ERROR_CODES.ENTITY_DESTROYED, entity.id);
});
