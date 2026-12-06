import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EntityManager } from '../../src/index.js';

test('10,000 activation diagnostics/state reads are observational and frozen', () => {
  const manager = new EntityManager();
  const entity = manager.createEntity();
  manager.attachComponent(entity, 'position', { x: 1 });
  manager.setActive(entity, false);
  const before = manager.getState(entity);
  for (let i = 0; i < 10000; i += 1) {
    const diag = manager.diagnostics;
    const state = manager.getState(entity);
    const active = manager.isActive(entity);
    assert.ok(Object.isFrozen(diag));
    assert.ok(Object.isFrozen(state));
    assert.equal(active, false);
    assert.equal(state.active, false);
    assert.equal(diag.activeCount, 0);
    assert.equal(diag.inactiveCount, 1);
  }
  const after = manager.getState(entity);
  assert.deepEqual(after, before);
  assert.deepEqual(manager.getComponent(entity, 'position'), { x: 1 });
});
