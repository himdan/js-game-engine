import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  PHYSICS_ERROR_CODES,
  PhysicsManager
} from '../../src/index.js';
import { makeOwner, rectangle } from '../fakes/physics-fixtures.js';

function capture(fn) {
  try { fn(); } catch (e) { return e; }
  throw new Error('expected throw');
}

test('physics errors expose stable code/phase/field and frozen details', () => {
  const manager = new PhysicsManager();
  const e = capture(() => manager.register('', makeOwner(), rectangle()));
  assert.equal(e.name, 'PhysicsError');
  assert.equal(e.code, PHYSICS_ERROR_CODES.INVALID_NAME);
  assert.equal(e.phase, 'register');
  assert.equal(e.field, 'name');
  assert.ok(Object.isFrozen(e.details));
});

test('rejections are atomic and recorded; getState rejection records operation', () => {
  const manager = new PhysicsManager();
  const h = manager.register('a', makeOwner(), rectangle(), { x: 1 });
  const before = manager.getState(h);
  const seq = manager.diagnostics.lastOperation.sequence;
  const err = capture(() => manager.setPose(h, Number.NaN, 0));
  assert.equal(err.code, PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE);
  assert.deepEqual(manager.getState(h), before);
  const diag = manager.diagnostics;
  assert.equal(diag.lastOperation.outcome, 'rejected');
  assert.equal(diag.lastOperation.code, PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE);
  assert.equal(diag.lastOperation.sequence, seq + 1);
  assert.equal(diag.lastFailure.code, PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE);

  const seq2 = manager.diagnostics.lastOperation.sequence;
  capture(() => manager.getState(999));
  assert.equal(manager.diagnostics.lastOperation.operation, 'getState');
  assert.equal(manager.diagnostics.lastOperation.outcome, 'rejected');
  assert.equal(manager.diagnostics.lastOperation.sequence, seq2 + 1);
});
