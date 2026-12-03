import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BodyType, PhysicsManager } from '../../src/index.js';
import { circle, makeOwner, rectangle } from '../fakes/physics-fixtures.js';

function approx(actual, expected, eps = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= eps, `expected ${actual} ≈ ${expected}`);
}

test('dynamic-dynamic impulse response is deterministic and uses lower restitution', () => {
  const run = () => {
    const m = new PhysicsManager();
    const a = m.register('a', makeOwner('a'), rectangle(10, 10), { x: 0, y: 0, velocityX: 2, velocityY: 0, bodyType: BodyType.DYNAMIC, mass: 1, restitution: 1 });
    const b = m.register('b', makeOwner('b'), rectangle(10, 10), { x: 8, y: 0, velocityX: -1, velocityY: 0, bodyType: BodyType.DYNAMIC, mass: 1, restitution: 0 });
    m.step(1);
    return [m.getState(a), m.getState(b)].map((s) => ({ x: s.x, y: s.y, vx: s.velocityX, vy: s.velocityY }));
  };
  const r1 = run();
  const r2 = run();
  assert.deepEqual(r1, r2);
  // min restitution 0, equal mass, 1D: post-impulse velocities converge to 0.5, 0.5
  approx(r1[0].vx, 0.5);
  approx(r1[1].vx, 0.5);
});

test('dynamic-static collision changes only dynamic body', () => {
  const m = new PhysicsManager();
  const d = m.register('d', makeOwner('d'), circle(5), { x: 0, y: 0, velocityX: 2, velocityY: 0, bodyType: BodyType.DYNAMIC, mass: 1, restitution: 1 });
  const s = m.register('s', makeOwner('s'), rectangle(10, 10), { x: 8, y: 0, bodyType: BodyType.STATIC, mass: 10, restitution: 0 });
  m.step(1);
  const ds = m.getState(d);
  const ss = m.getState(s);
  approx(ss.x, 8);
  approx(ss.y, 0);
  approx(ss.velocityX, 0);
  approx(ss.velocityY, 0);
  // min restitution 0 against static: dynamic velocity becomes 0 along normal
  approx(ds.velocityX, 0);
});

test('dynamic-kinematic collision changes only dynamic body', () => {
  const m = new PhysicsManager();
  const d = m.register('d', makeOwner('d'), circle(5), { x: 0, y: 0, velocityX: 2, velocityY: 0, bodyType: BodyType.DYNAMIC, mass: 1, restitution: 1 });
  const k = m.register('k', makeOwner('k'), rectangle(10, 10), { x: 8, y: 0, velocityX: 0, velocityY: 0, bodyType: BodyType.KINEMATIC, mass: 5, restitution: 0 });
  m.step(1);
  const ds = m.getState(d);
  const ks = m.getState(k);
  approx(ks.velocityX, 0);
  approx(ks.velocityY, 0);
  approx(ks.x, 8); // kinematic integrated but no response; velocity 0 so stays
  approx(ds.velocityX, 0);
});

test('disabled or released colliders do not participate in response', () => {
  const m = new PhysicsManager();
  const d = m.register('d', makeOwner('d'), rectangle(10, 10), { x: 0, y: 0, velocityX: 2, velocityY: 0, bodyType: BodyType.DYNAMIC });
  const other = m.register('o', makeOwner('o'), rectangle(10, 10), { x: 8, y: 0, bodyType: BodyType.STATIC });
  m.setEnabled(other, false);
  m.step(1);
  const ds = m.getState(d);
  approx(ds.x, 2);
  approx(ds.velocityX, 2);
});

test('static and kinematic bodies are not moved by response', () => {
  const m = new PhysicsManager();
  const s = m.register('s', makeOwner('s'), rectangle(10, 10), { x: 0, y: 0, bodyType: BodyType.STATIC, velocityX: 5 });
  const k = m.register('k', makeOwner('k'), rectangle(10, 10), { x: 20, y: 0, bodyType: BodyType.KINEMATIC, velocityX: -1 });
  const d = m.register('d', makeOwner('d'), rectangle(10, 10), { x: 10, y: 0, bodyType: BodyType.DYNAMIC, velocityX: 0 });
  m.step(1);
  const ss = m.getState(s);
  const ks = m.getState(k);
  assert.equal(ss.x, 0); // static does not integrate
  assert.equal(ss.velocityX, 5);
  assert.equal(ks.x, 19); // kinematic integrates, no response
});

test('invalid response computation is atomic when non-finite would occur', () => {
  const m = new PhysicsManager();
  const a = m.register('a', makeOwner('a'), rectangle(10, 10), { x: 0, y: 0, velocityX: 1, bodyType: BodyType.DYNAMIC, mass: Number.MIN_VALUE, restitution: 1 });
  const b = m.register('b', makeOwner('b'), rectangle(10, 10), { x: 5, y: 0, velocityX: -1, bodyType: BodyType.DYNAMIC, mass: 1, restitution: 1 });
  const beforeA = m.getState(a);
  const beforeB = m.getState(b);
  const stepCount = m.diagnostics.stepCount;
  assert.throws(() => m.step(1), (e) => e.code === 'INVALID_COLLIDER_VALUE');
  assert.deepEqual(m.getState(a), beforeA);
  assert.deepEqual(m.getState(b), beforeB);
  assert.equal(m.diagnostics.stepCount, stepCount);
});
