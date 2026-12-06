import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EventManager, EventManagerState } from '../../src/index.js';

test('publish stores frozen events in order with monotonic sequence', () => {
  const manager = new EventManager({ capacity: 4, stage: 'test' });
  manager.attach();
  const p1 = { a: 1, nested: { b: 2 } };
  const e1 = manager.publish('foo', p1);
  const e2 = manager.publish('bar', { x: 1 });
  assert.equal(e1.sequence, 1);
  assert.equal(e2.sequence, 2);
  assert.equal(e1.type, 'foo');
  assert.equal(e1.stage, 'test');
  assert.ok(Object.isFrozen(e1));
  assert.ok(Object.isFrozen(e1.payload));
  assert.ok(Object.isFrozen(e1.payload.nested));
  p1.a = 999;
  p1.nested.b = 999;
  assert.equal(e1.payload.a, 1);
  assert.equal(e1.payload.nested.b, 2);

  const snap = manager.snapshot();
  assert.ok(Object.isFrozen(snap));
  assert.equal(snap.length, 2);
  assert.equal(snap[0], e1);
  assert.equal(snap[1], e2);
});

test('drain returns frozen ordered snapshots and empties queue', () => {
  const manager = new EventManager({ capacity: 4 });
  manager.attach();
  manager.publish('a', { i: 1 });
  manager.publish('b', { i: 2 });
  const drained = manager.drain();
  assert.ok(Object.isFrozen(drained));
  assert.deepEqual(drained.map((e) => e.type), ['a', 'b']);
  assert.deepEqual(manager.snapshot(), []);
  assert.equal(manager.diagnostics.size, 0);
  assert.equal(manager.diagnostics.drainedCount, 2);
});

test('clear empties queue without returning records and sequence never reused', () => {
  const manager = new EventManager({ capacity: 4 });
  manager.attach();
  manager.publish('a', {});
  manager.publish('b', {});
  const result = manager.clear();
  assert.equal(result, null);
  assert.deepEqual(manager.snapshot(), []);
  const e3 = manager.publish('c', {});
  assert.equal(e3.sequence, 3);
});

test('snapshot and drain are observational/correct after disposal diagnostics readable', () => {
  const manager = new EventManager({ capacity: 2 });
  manager.attach();
  manager.publish('a', {});
  manager.dispose();
  assert.equal(manager.state, EventManagerState.DISPOSED);
  assert.ok(Object.isFrozen(manager.diagnostics));
  assert.throws(() => manager.publish('b', {}));
  assert.throws(() => manager.drain());
  assert.throws(() => manager.clear());
});
