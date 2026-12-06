import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EventManager } from '../../src/index.js';

test('10,000 diagnostics reads are observational and frozen', () => {
  const manager = new EventManager({ capacity: 8 });
  manager.attach();
  manager.publish('a', { i: 1 });
  const before = manager.snapshot();
  let first = null;
  for (let i = 0; i < 10000; i += 1) {
    const d = manager.diagnostics;
    if (i === 0) first = d;
    assert.ok(Object.isFrozen(d));
    assert.equal(d.size, 1);
  }
  assert.equal(manager.diagnostics, first);
  const after = manager.snapshot();
  assert.equal(after.length, before.length);
  assert.equal(after[0].sequence, before[0].sequence);
  assert.equal(after[0].type, before[0].type);
});
