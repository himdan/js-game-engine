import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EntityManager } from '../../src/index.js';
import { FakeComponent } from '../fakes/FakeComponent.js';
import { FakeEntityObserver } from '../fakes/FakeEntityObserver.js';

test('rejected operations are recorded without changing counts or either registry', () => {
  const observer = new FakeEntityObserver();
  const owner = new EntityManager();
  const other = new EntityManager();
  const entity = owner.createEntity();
  const foreign = other.createEntity();
  observer.sample(owner, 'created');

  assert.throws(
    () => owner.attachComponent(entity, 'position', null),
    (error) => error.code === 'INVALID_COMPONENT_DATA'
  );
  assert.throws(
    () => owner.getEntity(foreign),
    (error) => error.code === 'FOREIGN_ENTITY'
  );
  assert.throws(
    () => owner.query(['']),
    (error) => error.code === 'INVALID_QUERY'
  );
  observer.sample(owner, 'rejected');

  const [before, after] = observer.records;
  assert.equal(before.entityCount, 1);
  assert.equal(after.entityCount, 1);
  assert.equal(after.componentCount, 0);
  assert.deepEqual(after.entityIds, before.entityIds);
  assert.equal(after.lastOperation.outcome, 'rejected');
  assert.equal(after.lastOperation.code, 'INVALID_QUERY');
  assert.deepEqual(other.entityIds, ['e1']);
});

test('release callback failures are contained, recorded and do not stop remaining releases', () => {
  const manager = new EntityManager();
  const entity = manager.createEntity();
  const first = new FakeComponent('first').failRelease(new Error('release failed'));
  const second = new FakeComponent('second');
  const third = new FakeComponent('third');

  manager.attachComponent(entity, 'first', first);
  manager.attachComponent(entity, 'second', second);
  manager.attachComponent(entity, 'third', third);
  manager.destroyEntity(entity);

  assert.equal(manager.diagnostics.lastOperation.outcome, 'success');
  assert.deepEqual(manager.diagnostics.lastReleaseFailure, {
    code: 'RELEASE_FAILED',
    message: 'release failed',
    phase: 'release',
    entityId: 'e1',
    componentName: 'first',
    notification: 'release'
  });
  assert.deepEqual(
    second.calls.map((entry) => entry.reason),
    ['destroy']
  );
  assert.deepEqual(
    third.calls.map((entry) => entry.reason),
    ['destroy']
  );
  assert.equal(first.calls.length, 1);
});
