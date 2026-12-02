import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TransformManager } from '../../src/index.js';

function close(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) < 1e-12, `${message}: ${actual} != ${expected}`);
}

function chain() {
  const manager = new TransformManager();
  manager.register('e1');
  manager.register('e2');
  manager.register('e3');
  manager.setParent('e2', 'e1');
  manager.setParent('e3', 'e2');
  manager.setPosition('e1', 1, 2);
  manager.setPosition('e2', 3, 4);
  manager.setRotation('e2', Math.PI / 2);
  manager.setScale('e2', 2);
  manager.setPosition('e3', 5, 6);
  manager.setRotation('e3', Math.PI / 2);
  manager.setScale('e3', 3);
  return manager;
}

test('world reads resolve the full chain from root to leaf', () => {
  const manager = chain();
  const world = manager.getWorld('e3');

  close(world.position.x, -8, 'leaf world x');
  close(world.position.y, 16, 'leaf world y');
  close(world.rotation, Math.PI, 'leaf world rotation');
  assert.equal(world.scale, 6);
  assert.deepEqual(Object.keys(world), ['position', 'rotation', 'scale']);
  assert.equal(world.matrix, undefined);
  assert.ok(Object.isFrozen(world));
  assert.ok(Object.isFrozen(world.position));

  const repeated = manager.getWorld('e3');
  assert.deepEqual(repeated, world);
  assert.notEqual(repeated, world);
});

test('ancestor changes are visible on the next read without rewriting earlier snapshots', () => {
  const manager = chain();
  const before = manager.getWorld('e3');

  manager.setPosition('e1', 10, 20);
  const after = manager.getWorld('e3');
  close(after.position.x, 1, 'changed world x');
  close(after.position.y, 34, 'changed world y');
  close(before.position.x, -8, 'earlier x stays frozen');
  close(before.position.y, 16, 'earlier y stays frozen');

  for (let read = 0; read < 100; read += 1) {
    assert.deepEqual(manager.getWorld('e3'), after);
  }
});

test('reparenting recomputes world placement while preserving local values', () => {
  const manager = chain();
  const before = manager.getWorld('e3');
  const local = manager.getLocal('e3');

  manager.setParent('e3', 'e1');
  assert.deepEqual(manager.getLocal('e3'), local);
  const after = manager.getWorld('e3');
  assert.deepEqual(after.position, { x: 6, y: 8 });
  close(after.rotation, Math.PI / 2, 'reparented rotation');
  assert.equal(after.scale, 3);

  close(before.position.x, -8, 'earlier world x stays frozen');
  close(before.position.y, 16, 'earlier world y stays frozen');
});

test('root world snapshots equal local snapshots with no matrix exposure', () => {
  const manager = new TransformManager();
  manager.register('e1');
  manager.setPosition('e1', 3, -4);
  manager.setRotation('e1', 0.25);
  manager.setScale('e1', -2);

  const local = manager.getLocal('e1');
  const world = manager.getWorld('e1');
  assert.deepEqual(world, local);
  assert.notEqual(world, local);
  assert.ok(Object.isFrozen(world));
  assert.ok(Object.isFrozen(world.position));
  assert.equal(world.matrix, undefined);
});
