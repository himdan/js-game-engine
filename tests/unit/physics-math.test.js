import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeCurrentPairs, overlaps } from '../../src/physics/PhysicsMath.js';
import { rectangle, circle } from '../fakes/physics-fixtures.js';

function rec(id, shape, x, y) {
  return { id, shape, x, y };
}

test('strict overlap rules: rectangle-rectangle', () => {
  const a = rec(1, rectangle(10, 10), 0, 0);
  assert.equal(overlaps(a, rec(2, rectangle(10, 10), 9, 0)), true);
  assert.equal(overlaps(a, rec(2, rectangle(10, 10), 10, 0)), false); // edge
  assert.equal(overlaps(a, rec(2, rectangle(10, 10), 11, 0)), false);
});

test('strict overlap rules: circle-circle and rectangle-circle', () => {
  const c1 = rec(1, circle(5), 0, 0);
  assert.equal(overlaps(c1, rec(2, circle(5), 9.9, 0)), true);
  assert.equal(overlaps(c1, rec(2, circle(5), 10, 0)), false); // tangent
  const r = rec(1, rectangle(10, 10), 0, 0);
  assert.equal(overlaps(r, rec(2, circle(5), 9.9, 0)), true);
  assert.equal(overlaps(r, rec(2, circle(5), 10, 0)), false); // tangent at edge
  assert.equal(overlaps(rec(2, circle(5), 10, 0), r), false); // symmetric
});

test('pair ordering and self-pair exclusion', () => {
  const records = [
    rec(3, rectangle(10, 10), 0, 0),
    rec(1, rectangle(10, 10), 0, 0),
    rec(2, rectangle(10, 10), 0, 0)
  ].sort((a, b) => a.id - b.id);
  const pairs = computeCurrentPairs(records);
  assert.deepEqual(pairs.map((p) => [p.firstId, p.secondId]), [[1, 2], [1, 3], [2, 3]]);
  assert.ok(Object.isFrozen(pairs));
  assert.ok(pairs.every(Object.isFrozen));
});
