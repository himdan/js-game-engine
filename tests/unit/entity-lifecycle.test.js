import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EntityError,
  EntityManager,
  EntityManagerState,
  EntityState
} from '../../src/index.js';
import { FakeComponent } from '../fakes/FakeComponent.js';

test('manager lifecycle changes never alter entity state or composition', () => {
  const manager = new EntityManager();
  const entity = manager.createEntity();
  manager.attachComponent(entity, 'position', { x: 1 });

  manager.attach();
  assert.equal(manager.state, EntityManagerState.ACTIVE);
  manager.suspend();
  assert.equal(manager.state, EntityManagerState.SUSPENDED);
  assert.equal(entity.state, EntityState.LIVE);
  manager.resume();
  assert.equal(manager.state, EntityManagerState.ACTIVE);
  assert.equal(manager.getEntity(entity), entity);
  assert.deepEqual(manager.getComponent(entity, 'position'), { x: 1 });
});

test('release reasons are exact and release is preferred over dispose', () => {
  const manager = new EntityManager();
  const entity = manager.createEntity();
  const sequence = { value: 0 };
  const replace = new FakeComponent('replace', { sequence });
  const remove = new FakeComponent('remove', { sequence });
  const destroy = new FakeComponent('destroy', { sequence });
  const both = {
    release(context) {
      sequence.value += 1;
      this.calls.push({ action: 'release', reason: context.reason });
    },
    dispose(context) {
      sequence.value += 1;
      this.calls.push({ action: 'dispose', reason: context.reason });
    },
    calls: []
  };

  manager.attachComponent(entity, 'replace', replace);
  manager.attachComponent(entity, 'replace', { x: 1 });
  manager.attachComponent(entity, 'remove', remove);
  manager.removeComponent(entity, 'remove');
  manager.attachComponent(entity, 'destroy', destroy);
  manager.attachComponent(entity, 'both', both);
  manager.destroyEntity(entity);

  assert.deepEqual(
    replace.calls.map((entry) => entry.reason),
    ['replace']
  );
  assert.deepEqual(
    remove.calls.map((entry) => entry.reason),
    ['remove']
  );
  assert.deepEqual(
    destroy.calls.map((entry) => entry.reason),
    ['destroy']
  );
  assert.deepEqual(both.calls, [{ action: 'release', reason: 'destroy' }]);
  assert.equal(entity.state, EntityState.DESTROYED);
  assert.deepEqual(manager.entityIds, []);
});

test('manager disposal releases every component once and a fresh manager is empty', () => {
  const manager = new EntityManager();
  const first = manager.createEntity();
  const second = manager.createEntity();
  const components = [
    new FakeComponent('a'),
    new FakeComponent('b'),
    new FakeComponent('c')
  ];
  manager.attachComponent(first, 'a', components[0]);
  manager.attachComponent(first, 'b', components[1]);
  manager.attachComponent(second, 'c', components[2]);

  manager.dispose();

  assert.equal(manager.state, EntityManagerState.DISPOSED);
  assert.deepEqual(manager.entityIds, []);
  assert.equal(manager.diagnostics.entityCount, 0);
  assert.equal(manager.diagnostics.componentCount, 0);
  for (const component of components) {
    assert.deepEqual(
      component.calls.map((entry) => entry.reason),
      ['dispose']
    );
  }
  assert.throws(
    () => manager.destroyEntity(first),
    (error) =>
      error instanceof EntityError && error.code === 'MANAGER_DISPOSED'
  );

  const fresh = new EntityManager();
  assert.deepEqual(fresh.entityIds, []);
  assert.equal(fresh.createEntity().id, 'e1');
});
