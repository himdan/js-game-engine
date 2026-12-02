import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TransformManager } from '../../src/index.js';
import { FakeEntitySink } from '../fakes/FakeEntitySink.js';

test('registration accepts entity identities and entity-like objects without coupling', () => {
  const sink = new FakeEntitySink();
  const firstId = sink.create();
  const secondId = sink.create();
  const manager = new TransformManager();
  const other = new TransformManager();

  const first = manager.register(firstId);
  const second = manager.register({ id: secondId });

  assert.equal(first.entityId, 'e1');
  assert.equal(second.entityId, 'e2');
  assert.deepEqual(manager.transformIds, ['e1', 'e2']);
  assert.deepEqual(other.transformIds, []);

  manager.setPosition(first, 3, 4);
  assert.deepEqual(manager.getLocal(first), {
    position: { x: 3, y: 4 },
    rotation: 0,
    scale: 1
  });
  assert.deepEqual(manager.getLocal(second), {
    position: { x: 0, y: 0 },
    rotation: 0,
    scale: 1
  });
  assert.equal(other.hasTransform(firstId), false);
  assert.equal(other.hasTransform(secondId), false);
  assert.deepEqual(manager.getLocal('e2'), manager.getLocal(second));
});

test('entity sink identities are stable and diagnostics can be sampled observationally', () => {
  const sink = new FakeEntitySink();
  const manager = new TransformManager();
  const id = sink.create();
  manager.register(id);
  manager.setRotation(id, 1);

  const before = manager.diagnostics;
  sink.sample('after-rotation', manager);

  assert.equal(sink.samples.length, 1);
  assert.deepEqual(sink.samples[0].label, 'after-rotation');
  assert.deepEqual(sink.samples[0].transformIds, ['e1']);
  assert.deepEqual(sink.samples[0].rootIds, ['e1']);
  assert.equal(sink.samples[0].operation.operation, 'setRotation');
  assert.equal(sink.samples[0].state, manager.state);
  assert.equal(manager.diagnostics, before);
});
