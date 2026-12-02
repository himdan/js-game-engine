import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TransformManager, TRANSFORM_ERROR_CODES } from '../../src/index.js';
import { FakeEntitySink } from '../fakes/FakeEntitySink.js';
import { FakeTransformObserver } from '../fakes/FakeTransformObserver.js';

test('rejections are observable and foreign references cannot affect either registry', () => {
  const sink = new FakeEntitySink();
  const observer = new FakeTransformObserver({ sequence: 10 });
  sink.attachTransformObserver(observer);
  const manager = new TransformManager();
  const other = new TransformManager();

  for (let index = 0; index < 3; index += 1) {
    manager.register(sink.create());
  }
  const foreign = other.register('x1');
  manager.setPosition('e1', 3, 4);
  manager.setParent('e2', 'e1');

  assert.throws(
    () => manager.setParent('e3', foreign),
    (error) => error.code === TRANSFORM_ERROR_CODES.FOREIGN_TRANSFORM && error.field === 'parentId'
  );
  sink.sample('after-foreign-parent', manager);

  assert.deepEqual(manager.transformIds, ['e1', 'e2', 'e3']);
  assert.deepEqual(other.transformIds, ['x1']);
  assert.equal(manager.getParent('e3'), null);
  assert.equal(manager.getParent('e2').id, 'e1');
  assert.deepEqual(manager.getLocal('e1'), {
    position: { x: 3, y: 4 },
    rotation: 0,
    scale: 1
  });
  assert.equal(sink.samples[0].operation.outcome, 'rejected');
  assert.equal(sink.samples[0].operation.code, TRANSFORM_ERROR_CODES.FOREIGN_TRANSFORM);
  assert.equal(sink.samples[0].failure.field, 'parentId');
});

test('entity sink notifications are recorded and manager hooks detach direct children', () => {
  const recorderSink = new FakeEntitySink();
  const observer = new FakeTransformObserver({ sequence: 20 });
  recorderSink.attachTransformObserver(observer);
  recorderSink.destroy('e2');

  const sink = new FakeEntitySink();
  const manager = new TransformManager();
  sink.attachTransformObserver(manager);

  for (let index = 0; index < 3; index += 1) {
    manager.register(sink.create());
  }
  manager.setPosition('e2', 7, 8);
  manager.setParent('e2', 'e1');
  manager.setParent('e3', 'e2');

  sink.destroy('e2');
  sink.sample('after-destroy', manager);

  assert.deepEqual(observer.calls, [
    Object.freeze({ sequence: 20, action: 'destroy', entityId: 'e2' })
  ]);
  assert.deepEqual(manager.transformIds, ['e1', 'e3']);
  assert.equal(manager.getParent('e3'), null);
  assert.deepEqual(manager.getLocal('e3'), {
    position: { x: 0, y: 0 },
    rotation: 0,
    scale: 1
  });
  assert.equal(sink.samples[0].state, manager.state);
  assert.deepEqual(sink.samples[0].rootIds, ['e1', 'e3']);
  assert.equal(sink.samples[0].operation.operation, 'destroy');
  assert.equal(sink.samples[0].operation.outcome, 'success');
});
