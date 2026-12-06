import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EventManager, EventManagerState } from '../../src/index.js';

test('event diagnostics are frozen, observational, and cached until observable change', () => {
  const manager = new EventManager({ capacity: 4 });
  const d1 = manager.diagnostics;
  const d2 = manager.diagnostics;
  assert.equal(d1, d2);
  assert.ok(Object.isFrozen(d1));
  assert.equal(d1.state, EventManagerState.DETACHED);
  assert.equal(d1.size, 0);
  assert.equal(d1.capacity, 4);
  assert.equal(d1.publishedCount, 0);
  assert.equal(d1.drainedCount, 0);

  manager.attach();
  const d3 = manager.diagnostics;
  assert.notEqual(d1, d3);
  assert.equal(d3.state, EventManagerState.ACTIVE);

  const before = manager.diagnostics.lastOperation.sequence;
  manager.diagnostics;
  manager.diagnostics;
  assert.equal(manager.diagnostics.lastOperation.sequence, before);
});

test('diagnostics remain readable after disposal and report last records', () => {
  const manager = new EventManager({ capacity: 2 });
  manager.attach();
  manager.publish('x', {});
  manager.dispose();
  const d = manager.diagnostics;
  assert.equal(d.state, EventManagerState.DISPOSED);
  assert.ok(Object.isFrozen(d));
  assert.ok(Object.isFrozen(d.lastOperation));
  assert.equal(manager.diagnostics, d);
});
