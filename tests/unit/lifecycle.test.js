import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EngineError } from '../../src/errors/EngineError.js';
import {
  assertTransition,
  canTransition,
  LifecycleState
} from '../../src/engine/LifecycleState.js';

const { CREATED, INITIALIZED, RUNNING, PAUSED, STOPPED, DISPOSED } = LifecycleState;

test('exposes all six lifecycle states', () => {
  assert.deepEqual(Object.keys(LifecycleState), [
    'CREATED',
    'INITIALIZED',
    'RUNNING',
    'PAUSED',
    'STOPPED',
    'DISPOSED'
  ]);
  assert.ok(Object.isFrozen(LifecycleState));
});

test('allows every documented transition', () => {
  const allowed = [
    [CREATED, INITIALIZED],
    [CREATED, DISPOSED],
    [INITIALIZED, RUNNING],
    [INITIALIZED, DISPOSED],
    [RUNNING, PAUSED],
    [RUNNING, STOPPED],
    [RUNNING, DISPOSED],
    [PAUSED, RUNNING],
    [PAUSED, STOPPED],
    [PAUSED, DISPOSED],
    [STOPPED, DISPOSED]
  ];

  for (const [from, to] of allowed) {
    assert.equal(canTransition(from, to), true, `${from} -> ${to}`);
    assert.doesNotThrow(() => assertTransition(from, to, 'test'));
  }
});

test('rejects undocumented transitions with an actionable EngineError', () => {
  const rejected = [
    [CREATED, RUNNING],
    [CREATED, PAUSED],
    [INITIALIZED, PAUSED],
    [INITIALIZED, STOPPED],
    [RUNNING, CREATED],
    [PAUSED, CREATED],
    [PAUSED, INITIALIZED],
    [STOPPED, CREATED],
    [STOPPED, RUNNING],
    [DISPOSED, CREATED],
    [DISPOSED, DISPOSED]
  ];

  for (const [from, to] of rejected) {
    assert.equal(canTransition(from, to), false, `${from} -> ${to}`);
    assert.throws(
      () => assertTransition(from, to, 'test-operation'),
      (error) => {
        assert.ok(error instanceof EngineError);
        assert.equal(error.code, 'INVALID_TRANSITION');
        assert.equal(error.phase, from);
        assert.deepEqual(error.details, {
          from,
          to,
          operation: 'test-operation'
        });
        assert.match(error.message, /test-operation/);
        return true;
      }
    );
  }
});

test('STOPPED is terminal for start but can be disposed', () => {
  assert.equal(canTransition(STOPPED, RUNNING), false);
  assert.equal(canTransition(STOPPED, DISPOSED), true);
});
