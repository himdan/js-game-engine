import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EVENT_ERROR_CODES, EventManager } from '../../src/index.js';

test('invalid event name rejects atomically', () => {
  const manager = new EventManager({ capacity: 2 });
  manager.attach();
  const before = manager.snapshot();
  assert.throws(() => manager.publish('', {}), (e) => e?.code === EVENT_ERROR_CODES.INVALID_EVENT_NAME && e.field === 'type' && e.phase === 'publish');
  assert.throws(() => manager.publish('   ', {}), (e) => e?.code === EVENT_ERROR_CODES.INVALID_EVENT_NAME);
  assert.throws(() => manager.publish(null, {}), (e) => e?.code === EVENT_ERROR_CODES.INVALID_EVENT_NAME);
  assert.deepEqual(manager.snapshot(), before);
  assert.equal(manager.diagnostics.publishedCount, 0);
});

test('invalid payload rejects atomically', () => {
  const manager = new EventManager({ capacity: 2 });
  manager.attach();
  assert.throws(() => manager.publish('x', null), (e) => e?.code === EVENT_ERROR_CODES.INVALID_PAYLOAD && e.field === 'payload');
  assert.throws(() => manager.publish('x', []), (e) => e?.code === EVENT_ERROR_CODES.INVALID_PAYLOAD);
  assert.throws(() => manager.publish('x', 'nope'), (e) => e?.code === EVENT_ERROR_CODES.INVALID_PAYLOAD);
  assert.equal(manager.diagnostics.size, 0);
});

test('queue overflow rejects atomically with QUEUE_FULL', () => {
  const manager = new EventManager({ capacity: 1 });
  manager.attach();
  manager.publish('a', {});
  const before = manager.snapshot();
  assert.throws(() => manager.publish('b', {}), (e) => e?.code === EVENT_ERROR_CODES.QUEUE_FULL && e.field === 'capacity' && e.phase === 'publish');
  assert.equal(manager.snapshot().length, 1);
  assert.equal(manager.snapshot()[0].type, before[0].type);
  assert.equal(manager.diagnostics.publishedCount, 1);
  assert.equal(manager.diagnostics.lastFailure.code, EVENT_ERROR_CODES.QUEUE_FULL);
});
