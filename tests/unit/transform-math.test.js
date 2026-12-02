import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  TransformError,
  TRANSFORM_ERROR_CODES
} from '../../src/index.js';
import {
  compose,
  localSnapshot,
  rotate,
  validatePosition,
  validateRotation,
  validateScale
} from '../../src/transform/TransformMath.js';

function close(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) < 1e-12, `${message}: ${actual} != ${expected}`);
}

test('rotation helper uses radians and the documented orientation', () => {
  const right = rotate({ x: 1, y: 0 }, Math.PI / 2);
  close(right.x, 0, 'rotated x');
  close(right.y, 1, 'rotated y');

  const up = rotate({ x: 0, y: 1 }, Math.PI);
  close(up.x, 0, 'half-turn x');
  close(up.y, -1, 'half-turn y');
});

test('composition applies scale, then rotation, then translation', () => {
  const parent = Object.freeze({
    position: Object.freeze({ x: 10, y: 20 }),
    rotation: Math.PI / 2,
    scale: 2
  });
  const local = Object.freeze({
    position: Object.freeze({ x: 3, y: 4 }),
    rotation: Math.PI / 2,
    scale: 2
  });

  const world = compose(parent, local);
  close(world.position.x, 2, 'world x');
  close(world.position.y, 26, 'world y');
  close(world.rotation, Math.PI, 'world rotation');
  assert.equal(world.scale, 4);
  assert.deepEqual(Object.keys(world), ['position', 'rotation', 'scale']);
  assert.deepEqual(Object.keys(world.position), ['x', 'y']);
  assert.ok(Object.isFrozen(world));
  assert.ok(Object.isFrozen(world.position));
});

test('negative uniform scales propagate as sign changes', () => {
  const world = compose(
    { position: { x: 1, y: 2 }, rotation: 0, scale: -2 },
    { position: { x: 3, y: 4 }, rotation: 0, scale: -3 }
  );

  assert.deepEqual(world.position, { x: -5, y: -6 });
  assert.equal(world.rotation, 0);
  assert.equal(world.scale, 6);
});

test('local snapshots are deeply frozen and field order is stable', () => {
  const local = localSnapshot({
    position: { x: 1, y: -2 },
    rotation: 0.5,
    scale: -1
  });

  assert.deepEqual(local, { position: { x: 1, y: -2 }, rotation: 0.5, scale: -1 });
  assert.deepEqual(Object.keys(local), ['position', 'rotation', 'scale']);
  assert.deepEqual(Object.keys(local.position), ['x', 'y']);
  assert.ok(Object.isFrozen(local));
  assert.ok(Object.isFrozen(local.position));
});

test('validation rejects non-finite values and zero scale with exact fields', () => {
  assert.throws(
    () => validatePosition(Number.NaN, 1),
    (error) =>
      error instanceof TransformError &&
      error.code === TRANSFORM_ERROR_CODES.INVALID_POSITION &&
      error.field === 'x' &&
      error.phase === 'setPosition'
  );
  assert.throws(
    () => validatePosition(1, Infinity),
    (error) => error.code === TRANSFORM_ERROR_CODES.INVALID_POSITION && error.field === 'y'
  );
  assert.throws(
    () => validateRotation('1'),
    (error) => error.code === TRANSFORM_ERROR_CODES.INVALID_ROTATION && error.field === 'rotation'
  );
  assert.throws(
    () => validateScale(0),
    (error) => error.code === TRANSFORM_ERROR_CODES.INVALID_SCALE && error.field === 'scale'
  );
  assert.doesNotThrow(() => validateScale(-2));
});
