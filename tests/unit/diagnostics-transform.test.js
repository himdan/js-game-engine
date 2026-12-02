import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TransformManager, TransformManagerState } from '../../src/index.js';

const SNAPSHOT_FIELDS = [
  'state',
  'transformCount',
  'transformIds',
  'rootIds',
  'relationships',
  'lastOperation',
  'lastFailure'
];

test('fresh diagnostics expose exact frozen fields and are cached until change', () => {
  const manager = new TransformManager();
  const snapshot = manager.diagnostics;

  assert.deepEqual(Object.keys(snapshot), SNAPSHOT_FIELDS);
  assert.equal(snapshot.state, TransformManagerState.DETACHED);
  assert.equal(snapshot.transformCount, 0);
  assert.deepEqual(snapshot.transformIds, []);
  assert.deepEqual(snapshot.rootIds, []);
  assert.deepEqual(snapshot.relationships, []);
  assert.equal(snapshot.lastOperation, null);
  assert.equal(snapshot.lastFailure, null);
  assert.ok(Object.isFrozen(snapshot));
  assert.ok(Object.isFrozen(snapshot.transformIds));
  assert.ok(Object.isFrozen(snapshot.rootIds));
  assert.ok(Object.isFrozen(snapshot.relationships));
  assert.equal(manager.diagnostics, snapshot);
});

test('diagnostics report ordered relationships and recent records without mutation', () => {
  const manager = new TransformManager();
  manager.register('e1');
  manager.register('e2');
  manager.register('e3');
  manager.setParent('e3', 'e1');
  manager.setParent('e2', 'e1');
  manager.setPosition('e2', 5, 6);
  manager.getWorld('e2');
  assert.throws(() => manager.getLocal('missing'));

  const snapshot = manager.diagnostics;
  assert.deepEqual(Object.keys(snapshot), SNAPSHOT_FIELDS);
  assert.equal(snapshot.transformCount, 3);
  assert.deepEqual(snapshot.transformIds, ['e1', 'e2', 'e3']);
  assert.deepEqual(snapshot.rootIds, ['e1']);
  assert.deepEqual(snapshot.relationships, [
    Object.freeze({ entityId: 'e1', parentId: null, children: Object.freeze(['e2', 'e3']) }),
    Object.freeze({ entityId: 'e2', parentId: 'e1', children: Object.freeze([]) }),
    Object.freeze({ entityId: 'e3', parentId: 'e1', children: Object.freeze([]) })
  ]);
  assert.ok(Object.isFrozen(snapshot.relationships[0]));
  assert.ok(Object.isFrozen(snapshot.relationships[0].children));

  assert.equal(snapshot.lastOperation.sequence, 8);
  assert.equal(snapshot.lastOperation.operation, 'getLocal');
  assert.equal(snapshot.lastOperation.outcome, 'rejected');
  assert.equal(snapshot.lastOperation.code, 'UNKNOWN_TRANSFORM');
  assert.equal(snapshot.lastOperation.phase, 'getLocal');
  assert.equal(snapshot.lastOperation.field, 'target');
  assert.equal(snapshot.lastFailure.code, 'UNKNOWN_TRANSFORM');

  const sequence = snapshot.lastOperation.sequence;
  assert.equal(manager.diagnostics, snapshot);
  assert.equal(manager.diagnostics.lastOperation.sequence, sequence);
  assert.deepEqual(manager.getLocal('e2'), { position: { x: 5, y: 6 }, rotation: 0, scale: 1 });
  assert.equal(manager.diagnostics, snapshot);
});

test('diagnostics remain readable and deeply frozen after disposal', () => {
  const manager = new TransformManager();
  const transform = manager.register('e1');
  manager.setPosition('e1', 1, 2);
  assert.throws(() => manager.setScale('e1', 0));
  manager.dispose();

  const snapshot = manager.diagnostics;
  assert.deepEqual(Object.keys(snapshot), SNAPSHOT_FIELDS);
  assert.equal(snapshot.state, TransformManagerState.DISPOSED);
  assert.equal(snapshot.transformCount, 0);
  assert.deepEqual(snapshot.transformIds, []);
  assert.deepEqual(snapshot.rootIds, []);
  assert.deepEqual(snapshot.relationships, []);
  assert.equal(snapshot.lastOperation.operation, 'dispose');
  assert.equal(snapshot.lastFailure.code, 'INVALID_SCALE');
  assert.equal(transform.state, 'DESTROYED');
  assert.ok(Object.isFrozen(snapshot.lastOperation));
  assert.ok(Object.isFrozen(snapshot.lastFailure));
});
