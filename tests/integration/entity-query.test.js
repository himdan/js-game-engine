import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EntityManager } from '../../src/index.js';

test('queries stay complete and ordered as composition changes and entities are destroyed', () => {
  const manager = new EntityManager();
  const entities = [];
  for (let index = 0; index < 5; index += 1) {
    entities.push(manager.createEntity());
  }
  manager.attachComponent(entities[0], 'position', { x: 0 });
  manager.attachComponent(entities[0], 'health', { value: 0 });
  manager.attachComponent(entities[1], 'position', { x: 1 });
  manager.attachComponent(entities[2], 'health', { value: 2 });
  manager.attachComponent(entities[3], 'position', { x: 3 });
  manager.attachComponent(entities[3], 'health', { value: 3 });

  const required = ['position', 'health'];
  assert.deepEqual(manager.query(required), ['e1', 'e4']);
  assert.deepEqual(manager.query(required), ['e1', 'e4']);

  manager.removeComponent(entities[1], 'position');
  manager.destroyEntity('e4');
  manager.attachComponent(entities[4], 'position', { x: 4 });
  manager.attachComponent(entities[4], 'health', { value: 4 });

  const result = manager.query(required);
  assert.deepEqual(result, ['e1', 'e5']);
  assert.ok(Object.isFrozen(result));
  assert.throws(
    () => manager.getEntity('e4'),
    (error) => error.code === 'ENTITY_DESTROYED'
  );
  assert.deepEqual(manager.entityIds, ['e1', 'e2', 'e3', 'e5']);
});
