import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EntityError,
  EntityManager,
  ENTITY_ERROR_CODES
} from '../../src/index.js';

test('entity error codes cover every documented rejection and diagnostics-only failure', () => {
  const expected = [
    'INVALID_ENTITY',
    'UNKNOWN_ENTITY',
    'ENTITY_DESTROYED',
    'FOREIGN_ENTITY',
    'INVALID_COMPONENT_NAME',
    'INVALID_COMPONENT_DATA',
    'UNKNOWN_COMPONENT',
    'INVALID_QUERY',
    'REENTRANT_RELEASE',
    'MANAGER_DISPOSED',
    'INVALID_TRANSITION',
    'RELEASE_FAILED'
  ];
  for (const code of expected) {
    assert.equal(ENTITY_ERROR_CODES[code], code);
  }
  assert.ok(Object.isFrozen(ENTITY_ERROR_CODES));

  const error = new EntityError('UNKNOWN_ENTITY', 'missing', {
    phase: 'get',
    field: 'missing'
  });
  assert.equal(error.name, 'EntityError');
  assert.equal(error.code, 'UNKNOWN_ENTITY');
  assert.equal(error.phase, 'get');
  assert.equal(error.field, 'missing');
});

test('invalid lifecycle transitions and disposed-manager mutations carry stable fields', () => {
  const manager = new EntityManager();

  assert.throws(
    () => manager.suspend(),
    (error) =>
      error.code === ENTITY_ERROR_CODES.INVALID_TRANSITION &&
      error.phase === 'lifecycle' &&
      error.field === 'state'
  );

  manager.dispose();
  assert.throws(
    () => manager.createEntity(),
    (error) =>
      error.code === ENTITY_ERROR_CODES.MANAGER_DISPOSED &&
      error.phase === 'create' &&
      error.field === 'create'
  );
});

test('reentrant mutations from a release callback are rejected without escaping', () => {
  const manager = new EntityManager();
  const entity = manager.createEntity();
  let rejected = null;
  const value = {
    release() {
      try {
        manager.createEntity();
      } catch (error) {
        rejected = error;
      }
    }
  };

  manager.attachComponent(entity, 'value', value);
  manager.removeComponent(entity, 'value');

  assert.ok(rejected instanceof EntityError);
  assert.equal(rejected.code, ENTITY_ERROR_CODES.REENTRANT_RELEASE);
  assert.equal(rejected.phase, 'create');
  assert.deepEqual(manager.entityIds, ['e1']);
  assert.equal(
    manager.diagnostics.lastReleaseFailure,
    null,
    'a caught reentrancy rejection is not a release failure'
  );
});

test('activation errors expose stable codes, phases, and fields', () => {
  const manager = new EntityManager();
  const entity = manager.createEntity();
  assert.throws(() => manager.setActive(entity, 'nope'), (error) => {
    assert.equal(error.name, 'EntityError');
    assert.equal(error.code, ENTITY_ERROR_CODES.INVALID_ACTIVE_VALUE);
    assert.equal(error.phase, 'setActive');
    assert.equal(error.field, 'active');
    return true;
  });
  assert.throws(() => manager.isActive({}), (error) => {
    assert.equal(error.code, ENTITY_ERROR_CODES.INVALID_TARGET);
    assert.equal(error.phase, 'isActive');
    assert.equal(error.field, 'target');
    return true;
  });
  manager.dispose();
  assert.throws(() => manager.setActive('e1', true), (error) => {
    assert.equal(error.code, ENTITY_ERROR_CODES.MANAGER_DISPOSED);
    assert.equal(error.phase, 'setActive');
    return true;
  });
});
