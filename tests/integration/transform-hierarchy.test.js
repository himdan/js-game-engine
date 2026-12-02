import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  TransformError,
  TransformManager,
  TRANSFORM_ERROR_CODES
} from '../../src/index.js';
import { FakeEntitySink } from '../fakes/FakeEntitySink.js';

function ids(transforms) {
  return transforms.map((transform) => transform.id);
}

test('three-level hierarchy, reassignment and detach stay deterministic', () => {
  const sink = new FakeEntitySink();
  const manager = new TransformManager();
  for (let index = 0; index < 4; index += 1) {
    manager.register(sink.create());
  }

  manager.setParent('e3', 'e2');
  manager.setParent('e2', 'e1');
  manager.setParent('e4', 'e1');

  assert.equal(manager.getParent('e3').id, 'e2');
  assert.equal(manager.getParent('e2').id, 'e1');
  assert.deepEqual(ids(manager.getChildren('e1')), ['e2', 'e4']);
  assert.deepEqual(ids(manager.getChildren('e2')), ['e3']);
  assert.deepEqual(manager.diagnostics.rootIds, ['e1']);

  manager.setParent('e3', 'e1');
  assert.deepEqual(ids(manager.getChildren('e1')), ['e2', 'e3', 'e4']);
  assert.deepEqual(ids(manager.getChildren('e2')), []);

  manager.clearParent('e2');
  assert.equal(manager.getParent('e2'), null);
  assert.deepEqual(manager.diagnostics.rootIds, ['e1', 'e2']);
  assert.deepEqual(ids(manager.getChildren('e1')), ['e3', 'e4']);
});

test('rejected parent operations leave hierarchy and local values untouched', () => {
  const sink = new FakeEntitySink();
  const manager = new TransformManager();
  for (let index = 0; index < 3; index += 1) {
    manager.register(sink.create());
  }
  manager.setPosition('e2', 7, 8);
  manager.setParent('e2', 'e1');
  manager.setParent('e3', 'e2');

  const local = manager.getLocal('e2');
  const relationships = manager.diagnostics.relationships;
  assert.throws(
    () => manager.setParent('e1', 'e3'),
    (error) => error.code === TRANSFORM_ERROR_CODES.CYCLE_DETECTED
  );
  assert.throws(
    () => manager.setParent('e2', 'missing'),
    (error) =>
      error instanceof TransformError &&
      error.code === TRANSFORM_ERROR_CODES.UNKNOWN_TRANSFORM &&
      error.field === 'parentId'
  );

  assert.deepEqual(manager.getLocal('e2'), local);
  assert.equal(manager.getParent('e2').id, 'e1');
  assert.equal(manager.getParent('e3').id, 'e2');
  assert.deepEqual(manager.diagnostics.relationships, relationships);
  assert.deepEqual(manager.transformIds, ['e1', 'e2', 'e3']);
});
