import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  PHYSICS_ERROR_CODES,
  PhysicsManager,
  PhysicsManagerState
} from '../../src/index.js';
import { makeOwner, rectangle } from '../fakes/physics-fixtures.js';

function assertError(fn, code) {
  assert.throws(fn, (e) => e.code === code);
}

test('lifecycle transitions, idempotency and invalid transitions', () => {
  const manager = new PhysicsManager();
  const h = manager.register('a', makeOwner(), rectangle(), { x: 1 });
  const before = manager.getState(h);

  assertError(() => manager.suspend(), PHYSICS_ERROR_CODES.INVALID_TRANSITION);
  manager.attach();
  assert.equal(manager.state, PhysicsManagerState.ACTIVE);
  manager.attach();
  assert.equal(manager.state, PhysicsManagerState.ACTIVE);
  manager.suspend();
  assert.equal(manager.state, PhysicsManagerState.SUSPENDED);
  manager.suspend();
  manager.resume();
  assert.equal(manager.state, PhysicsManagerState.ACTIVE);
  manager.resume();
  assert.deepEqual(manager.getState(h), before);

  manager.dispose();
  assert.equal(manager.state, PhysicsManagerState.DISPOSED);
  assertError(() => manager.setPose(h, 2, 2), PHYSICS_ERROR_CODES.MANAGER_DISPOSED);
});
