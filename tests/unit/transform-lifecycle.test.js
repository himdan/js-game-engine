import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  TransformError,
  TransformManager,
  TransformManagerState,
  TransformState,
  TRANSFORM_ERROR_CODES
} from '../../src/index.js';

test('attach, suspend and resume are idempotent and record only state changes', () => {
  const manager = new TransformManager();
  const transform = manager.register('e1');
  const registrationSequence = manager.diagnostics.lastOperation.sequence;

  assert.equal(manager.attach(), manager);
  assert.equal(manager.state, TransformManagerState.ACTIVE);
  assert.equal(manager.diagnostics.lastOperation.sequence, registrationSequence + 1);
  assert.equal(manager.diagnostics.lastOperation.operation, 'lifecycle');
  assert.equal(manager.diagnostics.lastOperation.entityId, null);

  assert.equal(manager.suspend(), manager);
  assert.equal(manager.state, TransformManagerState.SUSPENDED);
  const suspendedSequence = manager.diagnostics.lastOperation.sequence;

  manager.attach();
  manager.suspend();
  assert.equal(manager.state, TransformManagerState.SUSPENDED);
  assert.equal(manager.diagnostics.lastOperation.sequence, suspendedSequence);

  assert.equal(manager.resume(), manager);
  assert.equal(manager.state, TransformManagerState.ACTIVE);
  const activeSequence = manager.diagnostics.lastOperation.sequence;
  manager.resume();
  assert.equal(manager.diagnostics.lastOperation.sequence, activeSequence);

  assert.equal(manager.state, TransformManagerState.ACTIVE);
  assert.equal(transform.state, TransformState.LIVE);
  assert.deepEqual(manager.getLocal(transform), {
    position: { x: 0, y: 0 },
    rotation: 0,
    scale: 1
  });
});

test('invalid lifecycle transitions reject with state details', () => {
  const manager = new TransformManager();

  assert.throws(
    () => manager.suspend(),
    (error) =>
      error instanceof TransformError &&
      error.code === TRANSFORM_ERROR_CODES.INVALID_TRANSITION &&
      error.phase === 'lifecycle' &&
      error.field === 'state' &&
      error.details.from === TransformManagerState.DETACHED &&
      error.details.to === TransformManagerState.SUSPENDED
  );
  assert.throws(
    () => manager.resume(),
    (error) => error.code === TRANSFORM_ERROR_CODES.INVALID_TRANSITION
  );

  assert.equal(manager.state, TransformManagerState.DETACHED);
  assert.equal(manager.diagnostics.lastOperation.code, TRANSFORM_ERROR_CODES.INVALID_TRANSITION);
});

test('entity destruction detaches direct children only and ignores unknown identities', () => {
  const manager = new TransformManager();
  for (const id of ['e1', 'e2', 'e3', 'e4']) {
    manager.register(id);
  }
  manager.setParent('e2', 'e1');
  manager.setParent('e3', 'e2');
  manager.setParent('e4', 'e1');
  manager.setPosition('e2', 5, 6);

  const localBefore = manager.getLocal('e2');
  manager.onEntityDestroyed('e1');

  assert.deepEqual(manager.transformIds, ['e2', 'e3', 'e4']);
  assert.equal(manager.getParent('e2'), null);
  assert.equal(manager.getParent('e4'), null);
  assert.equal(manager.getParent('e3').id, 'e2');
  assert.deepEqual(manager.getLocal('e2'), localBefore);
  assert.equal(manager.diagnostics.lastOperation.operation, 'destroy');
  assert.equal(manager.diagnostics.lastOperation.entityId, 'e1');
  assert.equal(manager.diagnostics.lastOperation.outcome, 'success');

  const sequence = manager.diagnostics.lastOperation.sequence;
  manager.onEntityDestroyed('missing');
  assert.equal(manager.diagnostics.lastOperation.sequence, sequence);
  assert.throws(
    () => manager.getLocal('e1'),
    (error) => error.code === TRANSFORM_ERROR_CODES.TRANSFORM_DESTROYED
  );
});

test('entity manager disposal only unlinks the observer', () => {
  const manager = new TransformManager();
  manager.register('e1');
  manager.attach();
  const observer = Object.freeze({ onEntityDestroyed() {} });
  manager._entityObserver = observer;
  const sequence = manager.diagnostics.lastOperation.sequence;

  manager.onEntityManagerDisposed();

  assert.equal(manager._entityObserver, null);
  assert.equal(manager.state, TransformManagerState.ACTIVE);
  assert.deepEqual(manager.transformIds, ['e1']);
  assert.equal(manager.diagnostics.lastOperation.sequence, sequence);
});

test('disposal clears records, is idempotent and does not share state with a fresh manager', () => {
  const manager = new TransformManager();
  const first = manager.register('e1');
  const second = manager.register('e2');
  manager.setParent(first, second);
  manager.setPosition(first, 1, 2);
  const snapshot = manager.getWorld(first);

  manager.dispose();

  assert.equal(manager.state, TransformManagerState.DISPOSED);
  assert.deepEqual(manager.transformIds, []);
  assert.equal(first.state, TransformState.DESTROYED);
  assert.equal(second.state, TransformState.DESTROYED);
  assert.equal(first._parentId, null);
  assert.equal(second._parentId, null);
  assert.deepEqual(snapshot, { position: { x: 1, y: 2 }, rotation: 0, scale: 1 });
  assert.equal(manager._entityObserver, null);

  const diagnostics = manager.diagnostics;
  assert.equal(diagnostics.state, TransformManagerState.DISPOSED);
  assert.equal(diagnostics.transformCount, 0);
  assert.deepEqual(diagnostics.transformIds, []);
  assert.deepEqual(diagnostics.rootIds, []);
  assert.deepEqual(diagnostics.relationships, []);
  assert.equal(diagnostics.lastOperation.operation, 'dispose');

  assert.throws(
    () => manager.register('e3'),
    (error) =>
      error.code === TRANSFORM_ERROR_CODES.MANAGER_DISPOSED &&
      error.phase === 'register' &&
      error.field === 'state' &&
      error.details.state === TransformManagerState.DISPOSED
  );
  assert.throws(
    () => manager.getLocal(first),
    (error) => error.code === TRANSFORM_ERROR_CODES.MANAGER_DISPOSED
  );
  const disposedSequence = manager.diagnostics.lastOperation.sequence;
  assert.equal(manager.dispose(), manager);
  assert.equal(manager.diagnostics.lastOperation.sequence, disposedSequence);

  const fresh = new TransformManager();
  assert.equal(fresh.state, TransformManagerState.DETACHED);
  assert.deepEqual(fresh.transformIds, []);
  assert.equal(fresh.register('e1').id, 'e1');
});
