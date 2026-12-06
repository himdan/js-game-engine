import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EVENT_ERROR_CODES, EventError, EventManager, EventManagerState } from '../../src/index.js';

test('EventError exposes stable fields and frozen details', () => {
  const err = new EventError(EVENT_ERROR_CODES.INVALID_EVENT_NAME, 'bad', { phase: 'publish', field: 'type', details: { type: '' } });
  assert.equal(err.name, 'EventError');
  assert.equal(err.code, EVENT_ERROR_CODES.INVALID_EVENT_NAME);
  assert.equal(err.phase, 'publish');
  assert.equal(err.field, 'type');
  assert.ok(Object.isFrozen(err.details));
  assert.equal(err.details.type, '');
});

test('EVENT_ERROR_CODES is frozen and complete for documented codes', () => {
  assert.ok(Object.isFrozen(EVENT_ERROR_CODES));
  for (const code of ['INVALID_EVENT', 'INVALID_EVENT_NAME', 'INVALID_PAYLOAD', 'QUEUE_FULL', 'INVALID_TARGET', 'INVALID_STATE', 'MANAGER_DISPOSED', 'FOREIGN_MANAGER']) {
    assert.equal(EVENT_ERROR_CODES[code], code);
  }
});

test('disposed manager rejects mutations with MANAGER_DISPOSED', () => {
  const manager = new EventManager({ capacity: 2 });
  manager.attach();
  manager.dispose();
  assert.throws(() => manager.publish('a', {}), (e) => e?.code === EVENT_ERROR_CODES.MANAGER_DISPOSED && e.phase === 'publish');
  assert.throws(() => manager.drain(), (e) => e?.code === EVENT_ERROR_CODES.MANAGER_DISPOSED);
  assert.throws(() => manager.clear(), (e) => e?.code === EVENT_ERROR_CODES.MANAGER_DISPOSED);
  assert.equal(manager.state, EventManagerState.DISPOSED);
});
