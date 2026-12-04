import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RenderManager, RENDER_ERROR_CODES } from '../../src/index.js';
import { makeRenderOwner } from '../fakes/render-fixtures.js';

function expectError(fn, code, field, phase) {
  assert.throws(fn, (error) => {
    assert.equal(error.name, 'RenderError');
    assert.equal(error.code, code);
    if (field !== undefined) assert.equal(error.field, field);
    if (phase !== undefined) assert.equal(error.phase, phase);
    assert.ok(Object.isFrozen(error.details));
    return true;
  });
}

test('render errors expose stable code/field/phase for definitions and targets', () => {
  const manager = new RenderManager();
  manager.attach();
  expectError(() => manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 0, y: 0, width: 1, height: 1, bad: true }), RENDER_ERROR_CODES.INVALID_RENDERABLE, 'bad', 'register');
  expectError(() => manager.getState('nope'), RENDER_ERROR_CODES.UNKNOWN_RENDERABLE, 'target', 'getState');
  expectError(() => manager.getState({}), RENDER_ERROR_CODES.INVALID_TARGET, 'target', 'getState');
});

test('patch and source errors expose stable code/field/phase', () => {
  const manager = new RenderManager();
  manager.attach();
  const snap = manager.register({ owner: makeRenderOwner(), type: 'IMAGE', x: 0, y: 0, width: 1, height: 1, source: 'asset' });
  expectError(() => manager.update(snap.id, { id: 2 }), RENDER_ERROR_CODES.INVALID_PATCH_FIELD, 'id', 'update');
  expectError(() => manager.update(snap.id, { source: '' }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'source', 'update');
  expectError(() => manager.register({ owner: makeRenderOwner(), type: 'TEXT', x: 0, y: 0, text: 123 }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'text', 'register');
});

test('foreign and frozen object targets report stable errors without mutating the target', () => {
  const manager = new RenderManager();
  manager.attach();
  const other = new RenderManager();
  other.attach();
  const foreign = other.register({ name: 'foreign', owner: makeRenderOwner(), type: 'CIRCLE', x: 0, y: 0, radius: 1 });
  const frozen = Object.freeze({ id: 99, label: 'frozen' });

  assert.throws(
    () => manager.getState(foreign),
    (error) => error.name === 'RenderError' && error.code === RENDER_ERROR_CODES.FOREIGN_RENDERABLE && error.details.id === foreign.id && Object.isFrozen(error.details)
  );
  assert.throws(
    () => manager.getState(frozen),
    (error) => error.name === 'RenderError' && error.code === RENDER_ERROR_CODES.INVALID_TARGET && error.details.valueKind === 'object' && Object.isFrozen(error.details)
  );
  assert.equal(Object.isFrozen(frozen), true);
  assert.equal(frozen.id, 99);
});

test('release and disposal report stable codes', () => {
  const manager = new RenderManager();
  manager.attach();
  const snap = manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 0, y: 0, width: 1, height: 1 });
  manager.release(snap.id);
  expectError(() => manager.getState(snap.id), RENDER_ERROR_CODES.RENDERABLE_RELEASED, 'target', 'getState');
  manager.dispose();
  expectError(() => manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 0, y: 0, width: 1, height: 1 }), RENDER_ERROR_CODES.MANAGER_DISPOSED, 'state', 'register');
});
