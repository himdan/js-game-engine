import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BodyType, PHYSICS_ERROR_CODES, PhysicsManager } from '../../src/index.js';
import { circle, makeOwner, rectangle } from '../fakes/physics-fixtures.js';

function assertPhysicsError(fn, code, field) {
  assert.throws(fn, (error) => {
    assert.equal(error.name, 'PhysicsError');
    assert.equal(error.code, code);
    if (field !== undefined) assert.equal(error.field, field);
    return true;
  });
}

test('acceleration, gravity scale, and friction integrate deterministically', () => {
  const manager = new PhysicsManager();
  manager.setGravity({ x: 0, y: 10 });
  const body = manager.register('b', makeOwner(), rectangle(), {
    x: 0, y: 0, velocityX: 1, velocityY: 0,
    accelerationX: 2, accelerationY: 0, gravityScale: 0.5, friction: 1, bodyType: BodyType.DYNAMIC
  });
  manager.step(0.5);
  const s = manager.getState(body);
  // velocity += (ax + gx*scale)*dt => vx = 1 + (2+0)*0.5 = 2, vy = 0 + (0+5)*0.5=2.5
  // friction damp = max(0,1-friction*dt)=0.5 => vx=1, vy=1.25
  // position += v*dt => x=0.5, y=0.625
  assert.equal(s.velocityX, 1);
  assert.equal(s.velocityY, 1.25);
  assert.equal(s.x, 0.5);
  assert.equal(s.y, 0.625);
});

test('default extended config preserves 008/009 behavior', () => {
  const manager = new PhysicsManager();
  const a = manager.register('a', makeOwner(), rectangle(), { x: 0, y: 0, velocityX: 2, velocityY: -1 });
  manager.step(0.5);
  manager.step(0.5);
  const s = manager.getState(a);
  assert.equal(s.x, 2);
  assert.equal(s.y, -1);
  assert.equal(s.velocityX, 2);
  assert.equal(s.velocityY, -1);
});

test('friction never reverses sign', () => {
  const manager = new PhysicsManager();
  const a = manager.register('a', makeOwner(), rectangle(), { velocityX: 1, friction: 100, bodyType: BodyType.DYNAMIC });
  manager.step(1);
  const s = manager.getState(a);
  assert.equal(s.velocityX, 0);
  assert.ok(s.x >= 0);
});

test('point collision is boundary inclusive for rectangle and circle', () => {
  const manager = new PhysicsManager();
  const r = manager.register('r', makeOwner(), rectangle(10, 10), { x: 0, y: 0 });
  const c = manager.register('c', makeOwner(), circle(5), { x: 20, y: 0 });
  assert.deepEqual([...manager.queryPoint(5, 0).matches], [r.id]); // edge
  assert.deepEqual([...manager.queryPoint(0, 5).matches], [r.id]);
  assert.deepEqual([...manager.queryPoint(20, 5).matches], [c.id]);
  assert.deepEqual([...manager.queryPoint(25, 0).matches], [c.id]);
  assert.deepEqual([...manager.queryPoint(100, 0).matches], []);
  const result = manager.queryPoint(5, 0);
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(result.point));
  assert.ok(Object.isFrozen(result.matches));
});

test('layer/mask filtering is symmetric and deterministic', () => {
  const manager = new PhysicsManager();
  const a = manager.register('a', makeOwner(), rectangle(10, 10), { x: 0, y: 0, layer: 0, mask: 0b10 });
  const b = manager.register('b', makeOwner(), rectangle(10, 10), { x: 0, y: 0, layer: 1, mask: 0b01 });
  const c = manager.register('c', makeOwner(), rectangle(10, 10), { x: 0, y: 0, layer: 1, mask: 0b00 }); // c does not allow a
  const obs = manager.collisions();
  assert.deepEqual(obs.currentPairs.map((p) => [p.firstId, p.secondId]), [[a.id, b.id]]);
});

test('trigger overlaps are reported but produce no physical response', () => {
  const manager = new PhysicsManager();
  const solid = manager.register('s', makeOwner(), rectangle(10, 10), { x: 0, y: 0, bodyType: BodyType.DYNAMIC, velocityX: 1 });
  const trigger = manager.register('t', makeOwner(), rectangle(10, 10), { x: 5, y: 0, trigger: true, bodyType: BodyType.STATIC });
  const before = manager.getState(solid);
  manager.step(1);
  const after = manager.getState(solid);
  const obs = manager.collisions();
  assert.deepEqual(obs.currentPairs.map((p) => [p.firstId, p.secondId]), [[solid.id, trigger.id]]);
  // no response from trigger: velocity unchanged, position advanced by velocity
  assert.equal(after.velocityX, before.velocityX);
  assert.equal(after.x, before.x + before.velocityX);
});

test('unsupported polygon/ccd fields are rejected atomically', () => {
  const manager = new PhysicsManager();
  const h = manager.register('a', makeOwner(), rectangle());
  const before = manager.getState(h);
  assertPhysicsError(() => manager.register('b', makeOwner(), rectangle(), { polygon: [] }), PHYSICS_ERROR_CODES.UNSUPPORTED_FEATURE, 'options');
  assertPhysicsError(() => manager.setBody(h, { ccd: true }), PHYSICS_ERROR_CODES.UNSUPPORTED_FEATURE, 'properties');
  assert.deepEqual(manager.getState(h), before);
  assert.deepEqual([...manager.colliderIds], [h.id]);
});
