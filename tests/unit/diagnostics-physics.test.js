import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PhysicsManager, PhysicsManagerState } from '../../src/index.js';
import { makeOwner, rectangle } from '../fakes/physics-fixtures.js';

test('diagnostics expose exact field order, freeze and cache until observable change', () => {
  const manager = new PhysicsManager();
  const a = manager.register('a', makeOwner(), rectangle(), { x: 0, y: 0 });
  manager.register('b', makeOwner(), rectangle(), { x: 0, y: 0 });
  manager.step(1);
  const d1 = manager.diagnostics;
  assert.deepEqual(Object.keys(d1), ['state', 'colliderCount', 'colliderIds', 'stepCount', 'currentPairCount', 'enteredPairCount', 'exitedPairCount', 'lastOperation', 'lastFailure']);
  assert.ok(Object.isFrozen(d1));
  assert.ok(Object.isFrozen(d1.colliderIds));
  assert.ok(Object.isFrozen(d1.lastOperation));
  assert.deepEqual(Object.keys(d1.lastOperation), ['sequence', 'operation', 'colliderId', 'outcome', 'code', 'phase', 'field']);
  const d2 = manager.diagnostics;
  assert.equal(d1, d2);
  manager.setPose(a, 1, 1);
  const d3 = manager.diagnostics;
  assert.notEqual(d1, d3);
  assert.equal(d3.lastOperation.operation, 'setPose');
});

test('diagnostics remain readable after disposal', () => {
  const manager = new PhysicsManager();
  manager.register('a', makeOwner(), rectangle());
  manager.dispose();
  const d = manager.diagnostics;
  assert.equal(d.state, PhysicsManagerState.DISPOSED);
  assert.equal(d.colliderCount, 0);
  assert.deepEqual([...d.colliderIds], []);
  assert.equal(manager.diagnostics, d);
});
