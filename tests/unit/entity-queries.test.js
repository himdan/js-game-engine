import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EntityError, EntityManager } from '../../src/index.js';

function composedManager() {
  const manager = new EntityManager();
  const both = manager.createEntity();
  const positionOnly = manager.createEntity();
  const healthOnly = manager.createEntity();
  const empty = manager.createEntity();

  manager.attachComponent(both, 'position', { x: 1 });
  manager.attachComponent(both, 'health', { value: 1 });
  manager.attachComponent(positionOnly, 'position', { x: 2 });
  manager.attachComponent(healthOnly, 'health', { value: 2 });
  return { manager, both, positionOnly, healthOnly, empty };
}

test('single and multi-name queries return complete frozen identity snapshots', () => {
  const { manager, both, positionOnly } = composedManager();

  const positions = manager.query(['position']);
  assert.deepEqual(positions, [both.id, positionOnly.id]);
  assert.ok(Object.isFrozen(positions));
  assert.deepEqual(manager.query(['position', 'health']), [both.id]);
  assert.deepEqual(manager.query(['  position  ', 'health', 'position']), [
    both.id
  ]);
});

test('repeated queries are stable and empty results are successful', () => {
  const { manager } = composedManager();

  assert.deepEqual(manager.query(['missing']), []);
  assert.deepEqual(manager.query(['position']), manager.query(['position']));
});

test('composition changes appear only in later queries', () => {
  const { manager, both, healthOnly, empty } = composedManager();
  const before = manager.query(['position', 'health']);

  manager.removeComponent(healthOnly, 'health');
  manager.attachComponent(empty, 'position', { x: 3 });
  manager.attachComponent(empty, 'health', { value: 3 });

  assert.deepEqual(before, [both.id]);
  assert.deepEqual(manager.query(['position', 'health']), [both.id, empty.id]);
});

test('invalid query requirements are rejected with INVALID_QUERY', () => {
  const { manager } = composedManager();

  for (const requirement of [[], 'position', null, ['position', ''], [7]]) {
    assert.throws(
      () => manager.query(requirement),
      (error) =>
        error instanceof EntityError &&
        error.code === 'INVALID_QUERY' &&
        error.phase === 'query' &&
        error.field === 'requiredNames'
    );
  }
});
