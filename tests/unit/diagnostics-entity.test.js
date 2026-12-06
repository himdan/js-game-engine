import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EntityError,
  EntityManager,
  EntityManagerState
} from '../../src/index.js';
import { FakeComponent } from '../fakes/FakeComponent.js';

test('diagnostics expose frozen bounded fields and never mutate state', () => {
  const manager = new EntityManager();
  const entity = manager.createEntity();
  const component = new FakeComponent('position');
  manager.attachComponent(entity, 'position', component);
  const snapshot = manager.diagnostics;

  assert.deepEqual(Object.keys(snapshot), [
    'state',
    'entityCount',
    'entityIds',
    'componentCount',
    'lastOperation',
    'lastReleaseFailure',
    'activeCount',
    'inactiveCount',
    'lastFailure'
  ]);
  assert.ok(Object.isFrozen(snapshot));
  assert.ok(Object.isFrozen(snapshot.entityIds));
  assert.deepEqual(snapshot.entityIds, ['e1']);
  assert.equal(snapshot.entityCount, 1);
  assert.equal(snapshot.componentCount, 1);
  assert.deepEqual(Object.keys(snapshot.lastOperation), [
    'sequence',
    'operation',
    'entityId',
    'componentName',
    'outcome',
    'code',
    'phase',
    'field'
  ]);
  assert.ok(Object.isFrozen(snapshot.lastOperation));
  assert.equal(manager.diagnostics, snapshot, 'unchanged state reuses the cached snapshot');

  manager.getEntity('e1');
  manager.getComponent('e1', 'position');
  assert.equal(manager.diagnostics, snapshot);
  assert.equal(component.calls.length, 0);
});

test('rejections and release failures are observable and survive disposal', () => {
  const manager = new EntityManager();
  const entity = manager.createEntity();
  const failing = new FakeComponent('bad').failRelease(new Error('boom'));
  manager.attachComponent(entity, 'bad', failing);
  manager.removeComponent(entity, 'bad');

  assert.throws(
    () => manager.query(['']),
    (error) => error instanceof EntityError && error.code === 'INVALID_QUERY'
  );

  const beforeDisposal = manager.diagnostics;
  assert.equal(beforeDisposal.lastOperation.outcome, 'rejected');
  assert.equal(beforeDisposal.lastOperation.code, 'INVALID_QUERY');
  assert.equal(beforeDisposal.lastReleaseFailure.code, 'RELEASE_FAILED');
  assert.ok(Object.isFrozen(beforeDisposal.lastReleaseFailure));

  manager.dispose();
  const afterDisposal = manager.diagnostics;
  assert.equal(afterDisposal.state, EntityManagerState.DISPOSED);
  assert.equal(afterDisposal.entityCount, 0);
  assert.equal(afterDisposal.componentCount, 0);
  assert.deepEqual(afterDisposal.entityIds, []);
  assert.equal(afterDisposal.lastOperation.operation, 'dispose');
  assert.equal(afterDisposal.lastReleaseFailure.message, 'boom');
  assert.ok(Object.isFrozen(afterDisposal));
});
