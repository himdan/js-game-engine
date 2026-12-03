import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BodyType,
  Collider,
  ColliderState,
  PHYSICS_ERROR_CODES,
  PhysicsManager,
  PhysicsManagerState
} from '../../src/index.js';
import { circle, makeOwner, rectangle } from '../fakes/physics-fixtures.js';

function assertPhysicsError(fn, code, field) {
  assert.throws(fn, (error) => {
    assert.equal(error.name, 'PhysicsError');
    assert.equal(error.code, code);
    if (field !== undefined) assert.equal(error.field, field);
    assert.ok(Object.isFrozen(error.details));
    return true;
  });
}

test('registers colliders with defaults, opaque owners and frozen snapshots', () => {
  const manager = new PhysicsManager();
  const owner = makeOwner('hero');
  const shape = rectangle(10, 20);
  const handle = manager.register('hero', owner, shape, { x: 1, y: 2 });

  assert.ok(handle instanceof Collider);
  assert.equal(handle.id, 1);
  assert.equal(handle.name, 'hero');
  assert.ok(Object.isFrozen(handle));
  assert.deepEqual([...manager.colliderIds], [1]);

  const snapshot = manager.getState(handle);
  assert.deepEqual(Object.keys(snapshot), ['id', 'name', 'owner', 'shape', 'x', 'y', 'velocityX', 'velocityY', 'enabled', 'bodyType', 'mass', 'restitution']);
  assert.equal(snapshot.id, 1);
  assert.equal(snapshot.name, 'hero');
  assert.equal(snapshot.owner, owner);
  assert.deepEqual(snapshot.shape, { type: 'rectangle', width: 10, height: 20 });
  assert.ok(Object.isFrozen(snapshot.shape));
  assert.equal(snapshot.x, 1);
  assert.equal(snapshot.y, 2);
  assert.equal(snapshot.velocityX, 0);
  assert.equal(snapshot.velocityY, 0);
  assert.equal(snapshot.enabled, true);
  assert.equal(snapshot.bodyType, 'KINEMATIC');
  assert.equal(snapshot.mass, 1);
  assert.equal(snapshot.restitution, 0);
  assert.ok(Object.isFrozen(snapshot));

  owner.label = 'mutated';
  assert.equal(manager.getState(handle).owner.label, 'mutated');
});

test('identities are monotonic and never reused; duplicate names reject atomically', () => {
  const manager = new PhysicsManager();
  const a = manager.register('a', makeOwner('a'), rectangle());
  const b = manager.register('b', makeOwner('b'), circle());
  manager.release(a);
  const c = manager.register('c', makeOwner('c'), rectangle());
  assert.deepEqual([...manager.colliderIds], [b.id, c.id]);
  assert.equal(c.id, 3);

  const before = manager.getState(b);
  assertPhysicsError(() => manager.register('b', makeOwner('x'), rectangle()), PHYSICS_ERROR_CODES.DUPLICATE_COLLIDER, 'name');
  assert.deepEqual(manager.getState(b), before);
  assert.deepEqual([...manager.colliderIds], [b.id, c.id]);
});

test('hasCollider/getState handle foreign, unknown and malformed targets', () => {
  const manager = new PhysicsManager();
  const other = new PhysicsManager();
  const h = manager.register('a', makeOwner(), rectangle());
  const foreign = other.register('f', makeOwner(), rectangle());
  assert.equal(manager.hasCollider(h), true);
  assert.equal(manager.hasCollider(foreign), false);
  assert.equal(manager.hasCollider(999), false);
  assert.equal(manager.hasCollider({}), false);
  assertPhysicsError(() => manager.getState(999), PHYSICS_ERROR_CODES.UNKNOWN_COLLIDER, 'target');
  assertPhysicsError(() => manager.getState(foreign), PHYSICS_ERROR_CODES.FOREIGN_COLLIDER, 'target');
  assertPhysicsError(() => manager.getState(null), PHYSICS_ERROR_CODES.INVALID_TARGET, 'target');
});

test('fixed step integrates enabled colliders linearly and is deterministic', () => {
  const run = () => {
    const manager = new PhysicsManager();
    const a = manager.register('a', makeOwner(), rectangle(), { x: 0, y: 0, velocityX: 2, velocityY: -1 });
    const b = manager.register('b', makeOwner(), circle(), { x: 10, y: 10, velocityX: 0, velocityY: 0, enabled: false });
    manager.step(0.5);
    manager.step(0.5);
    const as = manager.getState(a);
    const bs = manager.getState(b);
    return {
      a: { id: as.id, x: as.x, y: as.y, velocityX: as.velocityX, velocityY: as.velocityY, enabled: as.enabled },
      b: { id: bs.id, x: bs.x, y: bs.y, velocityX: bs.velocityX, velocityY: bs.velocityY, enabled: bs.enabled },
      step: manager.diagnostics.stepCount
    };
  };
  const r1 = run();
  const r2 = run();
  assert.deepEqual(r1, r2);
  assert.equal(r1.a.x, 2);
  assert.equal(r1.a.y, -1);
  assert.equal(r1.b.x, 10);
  assert.equal(r1.b.y, 10);
  assert.equal(r1.step, 2);
});

test('invalid step rejects atomically and does not change state', () => {
  const manager = new PhysicsManager();
  const a = manager.register('a', makeOwner(), rectangle(), { x: 1, y: 2, velocityX: 3, velocityY: 4 });
  const before = manager.getState(a);
  const seq = manager.diagnostics.lastOperation.sequence;
  for (const bad of [0, -1, Number.NaN, Infinity, '1', undefined]) {
    assertPhysicsError(() => manager.step(bad), PHYSICS_ERROR_CODES.INVALID_STEP, 'delta');
  }
  assert.deepEqual(manager.getState(a), before);
  assert.equal(manager.diagnostics.stepCount, 0);
  assert.equal(manager.diagnostics.lastFailure.code, PHYSICS_ERROR_CODES.INVALID_STEP);
  assert.ok(manager.diagnostics.lastOperation.sequence > seq);
});

test('collisions report current, entered and exited pairs in deterministic order', () => {
  const manager = new PhysicsManager();
  const a = manager.register('a', makeOwner(), rectangle(10, 10), { x: 0, y: 0 });
  const b = manager.register('b', makeOwner(), circle(5), { x: 100, y: 0, velocityX: -50, velocityY: 0 });
  const c = manager.register('c', makeOwner(), rectangle(10, 10), { x: 0, y: 0 }); // overlaps a initially

  const initial = manager.collisions();
  assert.deepEqual(Object.keys(initial), ['step', 'currentPairs', 'enteredPairs', 'exitedPairs', 'currentCount', 'enteredCount', 'exitedCount']);
  assert.equal(initial.step, 0);
  assert.deepEqual(initial.currentPairs.map((p) => [p.firstId, p.secondId]), [[a.id, c.id]]);
  assert.deepEqual(initial.enteredPairs, []);
  assert.deepEqual(initial.exitedPairs, []);

  manager.step(1); // b moves to x=50, still no overlap with a/c
  manager.setPose(b, 0, 0);
  const afterPose = manager.collisions();
  assert.deepEqual(afterPose.currentPairs.map((p) => [p.firstId, p.secondId]), [[a.id, b.id], [a.id, c.id], [b.id, c.id]]);
  assert.deepEqual(afterPose.enteredPairs, []); // pose edit does not create entered transition

  manager.setPose(b, 100, 0);
  manager.step(2); // moves b to 0,0
  const afterStep = manager.collisions();
  assert.deepEqual(afterStep.enteredPairs.map((p) => [p.firstId, p.secondId]), [[a.id, b.id], [b.id, c.id]]);
  assert.deepEqual(afterStep.currentPairs.map((p) => [p.firstId, p.secondId]), [[a.id, b.id], [a.id, c.id], [b.id, c.id]]);

  manager.step(2); // moves b to -100,0
  const exited = manager.collisions();
  assert.deepEqual(exited.exitedPairs.map((p) => [p.firstId, p.secondId]), [[a.id, b.id], [b.id, c.id]]);
});

test('edge/tangent contact is not overlap and disabled/released colliders are excluded', () => {
  const manager = new PhysicsManager();
  const a = manager.register('a', makeOwner(), rectangle(10, 10), { x: 0, y: 0 });
  const b = manager.register('b', makeOwner(), rectangle(10, 10), { x: 10, y: 0 }); // edge touch with a
  const c = manager.register('c', makeOwner(), circle(5), { x: 20, y: 0 }); // tangent to b edge, no overlap
  assert.deepEqual(manager.collisions().currentPairs, []);

  manager.setPose(b, 9, 0);
  assert.deepEqual(manager.collisions().currentPairs.map((p) => [p.firstId, p.secondId]), [[a.id, b.id]]);
  manager.setEnabled(b, false);
  assert.deepEqual(manager.collisions().currentPairs, []);
  manager.setEnabled(b, true);
  manager.release(b);
  assert.deepEqual(manager.collisions().currentPairs, []);
  assert.equal(manager.hasCollider(b), false);
});

test('release and dispose clear records, keep diagnostics readable and are safe', () => {
  const manager = new PhysicsManager();
  const a = manager.register('a', makeOwner(), rectangle());
  manager.step(1);
  const before = manager.diagnostics;
  manager.release(a);
  assertPhysicsError(() => manager.getState(a), PHYSICS_ERROR_CODES.COLLIDER_RELEASED, 'target');
  assert.deepEqual([...manager.colliderIds], []);
  manager.dispose();
  const disposed = manager.diagnostics;
  assert.equal(disposed.state, PhysicsManagerState.DISPOSED);
  assert.deepEqual([...disposed.colliderIds], []);
  assert.equal(disposed.colliderCount, 0);
  const seq = disposed.lastOperation.sequence;
  manager.dispose();
  assert.equal(manager.diagnostics.lastOperation.sequence, seq);
  assertPhysicsError(() => manager.register('b', makeOwner(), rectangle()), PHYSICS_ERROR_CODES.MANAGER_DISPOSED, 'state');
});

test('register and setBody expose validated body properties and defaults', () => {
  const manager = new PhysicsManager();
  const a = manager.register('a', makeOwner('a'), rectangle(), { bodyType: BodyType.DYNAMIC, mass: 2, restitution: 0.5 });
  let s = manager.getState(a);
  assert.equal(s.bodyType, 'DYNAMIC');
  assert.equal(s.mass, 2);
  assert.equal(s.restitution, 0.5);

  manager.setBody(a, { restitution: 0.25 });
  s = manager.getState(a);
  assert.equal(s.bodyType, 'DYNAMIC');
  assert.equal(s.mass, 2);
  assert.equal(s.restitution, 0.25);

  manager.setBody(a, { bodyType: BodyType.STATIC, mass: 10, restitution: 1 });
  s = manager.getState(a);
  assert.equal(s.bodyType, 'STATIC');
  assert.equal(s.mass, 10);
  assert.equal(s.restitution, 1);
});

test('collision observations remain compatible and frozen after response steps', () => {
  const manager = new PhysicsManager();
  manager.register('a', makeOwner('a'), rectangle(10, 10), { x: 0, y: 0, bodyType: BodyType.DYNAMIC, velocityX: 1 });
  manager.register('b', makeOwner('b'), rectangle(10, 10), { x: 5, y: 0, bodyType: BodyType.STATIC });
  manager.step(1);
  const obs = manager.collisions();
  assert.deepEqual(Object.keys(obs), ['step', 'currentPairs', 'enteredPairs', 'exitedPairs', 'currentCount', 'enteredCount', 'exitedCount']);
  assert.ok(Object.isFrozen(obs));
  assert.ok(Object.isFrozen(obs.currentPairs));
  assert.ok(Object.isFrozen(obs.enteredPairs));
  assert.ok(Object.isFrozen(obs.exitedPairs));
  const snap = manager.getState(1);
  assert.ok(Object.isFrozen(snap));
  assert.deepEqual(Object.keys(snap), ['id', 'name', 'owner', 'shape', 'x', 'y', 'velocityX', 'velocityY', 'enabled', 'bodyType', 'mass', 'restitution']);
});
