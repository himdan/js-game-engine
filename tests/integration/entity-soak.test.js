import assert from 'node:assert/strict';
import { test } from 'node:test';
import { performance } from 'node:perf_hooks';
import { EntityManager, EntityManagerState } from '../../src/index.js';

const ENTITIES = 1000;
const OPERATIONS = 1000;
const QUERIES = 10000;
const CYCLES = 100;
const BUDGET_MS = 0.167; // 1 percent of the 16.67 ms frame budget

test('1,000 entities, 1,000 component operations and 10,000 queries stay bounded and fast', () => {
  const manager = new EntityManager();
  manager.attach();
  let releases = 0;

  for (let index = 0; index < ENTITIES; index += 1) {
    const entity = manager.createEntity();
    if (index % 2 === 0) {
      manager.attachComponent(entity, 'position', { x: index });
    }
    if (index % 3 === 0) {
      manager.attachComponent(entity, 'health', { value: index });
    }
  }

  const identities = manager.entityIds;
  assert.equal(identities.length, ENTITIES);
  assert.equal(new Set(identities).size, ENTITIES);

  for (let index = 0; index < OPERATIONS / 2; index += 1) {
    const entity = identities[index];
    manager.attachComponent(entity, 'speed', {
      release() {
        releases += 1;
      }
    });
  }
  for (let index = 0; index < OPERATIONS / 2; index += 1) {
    manager.removeComponent(identities[index], 'speed');
  }
  assert.equal(releases, OPERATIONS / 2);

  const expected = identities.filter((id) => Number(id.slice(1)) % 6 === 1);
  const requirements = [
    ['position', 'health'],
    ['position'],
    ['health'],
    ['position', 'health', 'missing']
  ];
  const start = performance.now();
  for (let index = 0; index < QUERIES; index += 1) {
    const result = manager.query(requirements[index % requirements.length]);
    if (index % 1000 === 0) {
      assert.ok(Object.isFrozen(result));
      if (index % 4000 === 0) {
        assert.deepEqual(result, expected);
      }
    }
  }
  const elapsed = performance.now() - start;
  const mean = elapsed / QUERIES;
  assert.ok(mean < BUDGET_MS, `mean ${mean.toFixed(4)} ms exceeds ${BUDGET_MS} ms`);

  for (let cycle = 0; cycle < CYCLES; cycle += 1) {
    manager.suspend();
    manager.resume();
    assert.deepEqual(manager.entityIds, identities);
  }

  const snapshot = manager.diagnostics;
  assert.equal(snapshot.entityCount, ENTITIES);
  assert.equal(snapshot.state, EntityManagerState.ACTIVE);
  assert.equal(snapshot.lastOperation.operation, 'lifecycle');
  assert.equal(snapshot.lastReleaseFailure, null);

  manager.dispose();
  assert.equal(manager.diagnostics.entityCount, 0);
  assert.equal(manager.diagnostics.componentCount, 0);
  assert.equal(releases, OPERATIONS / 2, 'released components are never released twice');
  assert.equal(manager.diagnostics.state, EntityManagerState.DISPOSED);

  const fresh = new EntityManager();
  assert.deepEqual(fresh.entityIds, []);
  assert.equal(fresh.createEntity().id, 'e1');
});
