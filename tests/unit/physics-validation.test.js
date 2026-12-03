import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  PHYSICS_ERROR_CODES,
  PhysicsManager
} from '../../src/index.js';
import { circle, makeOwner, rectangle } from '../fakes/physics-fixtures.js';

function assertPhysicsError(fn, code, field) {
  assert.throws(
    fn,
    (error) => {
      assert.equal(error.name, 'PhysicsError');
      assert.equal(error.code, code);
      assert.equal(error.field, field);
      assert.ok(Object.isFrozen(error.details));
      return true;
    }
  );
}

test('validation rejects invalid names, owners, shapes and options atomically', () => {
  const manager = new PhysicsManager();
  const owner = makeOwner();

  assertPhysicsError(() => manager.register('   ', owner, rectangle()), PHYSICS_ERROR_CODES.INVALID_NAME, 'name');
  assertPhysicsError(() => manager.register('a', null, rectangle()), PHYSICS_ERROR_CODES.INVALID_OWNER, 'owner');
  assertPhysicsError(() => manager.register('a', owner, { type: 'rectangle', width: 0, height: 1 }), PHYSICS_ERROR_CODES.INVALID_SHAPE, 'shape');
  assertPhysicsError(() => manager.register('a', owner, circle(-1)), PHYSICS_ERROR_CODES.INVALID_SHAPE, 'shape');
  assertPhysicsError(() => manager.register('a', owner, rectangle(), { x: Number.NaN }), PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE, 'x');
  assertPhysicsError(() => manager.register('a', owner, rectangle(), { enabled: 'yes' }), PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE, 'enabled');

  assert.deepEqual([...manager.colliderIds], []);
  assert.equal(manager.diagnostics.colliderCount, 0);
});

test('target resolution distinguishes malformed, unknown, foreign, released and destroyed targets', () => {
  const manager = new PhysicsManager();
  const other = new PhysicsManager();
  const handle = manager.register('a', makeOwner('a'), rectangle());
  const foreign = other.register('foreign', makeOwner('f'), rectangle());
  manager.release(handle);

  assertPhysicsError(() => manager.getState({}), PHYSICS_ERROR_CODES.INVALID_TARGET, 'target');
  assertPhysicsError(() => manager.getState(999), PHYSICS_ERROR_CODES.UNKNOWN_COLLIDER, 'target');
  assertPhysicsError(() => manager.getState(foreign), PHYSICS_ERROR_CODES.FOREIGN_COLLIDER, 'target');
  assertPhysicsError(() => manager.getState(handle), PHYSICS_ERROR_CODES.COLLIDER_RELEASED, 'target');

  manager.dispose();
  const destroyed = new PhysicsManager();
  const h2 = destroyed.register('b', makeOwner('b'), rectangle());
  destroyed.dispose();
  assertPhysicsError(() => destroyed.getState(h2), PHYSICS_ERROR_CODES.COLLIDER_DESTROYED, 'target');
});
