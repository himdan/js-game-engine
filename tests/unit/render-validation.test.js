import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RenderManager, RENDER_ERROR_CODES } from '../../src/index.js';
import { makeRenderOwner } from '../fakes/render-fixtures.js';

function assertRenderError(fn, code, field) {
  assert.throws(fn, (error) => {
    assert.equal(error.name, 'RenderError');
    assert.equal(error.code, code);
    if (field !== undefined) assert.equal(error.field, field);
    assert.ok(Object.isFrozen(error.details));
    return true;
  });
}

test('register rejects invalid definitions atomically', () => {
  const manager = new RenderManager();
  manager.attach();
  assertRenderError(() => manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 0, y: 0, width: -1, height: 1 }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'width');
  assertRenderError(() => manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 0, y: 0, width: 1, height: 1, bad: true }), RENDER_ERROR_CODES.INVALID_RENDERABLE, 'bad');
  assert.equal(manager.diagnostics.renderableCount, 0);
  assert.deepEqual([...manager.diagnostics.renderableIds], []);
});

test('duplicate live names reject atomically and released names can be reused', () => {
  const manager = new RenderManager();
  manager.attach();
  const first = manager.register({ name: 'hud', owner: makeRenderOwner(), type: 'TEXT', x: 0, y: 0, text: 'a' });
  assertRenderError(() => manager.register({ name: ' hud ', owner: makeRenderOwner(), type: 'TEXT', x: 1, y: 1, text: 'b' }), RENDER_ERROR_CODES.DUPLICATE_RENDERABLE_NAME, 'name');
  assert.equal(manager.diagnostics.renderableCount, 1);
  manager.release(first.id);
  const second = manager.register({ name: 'hud', owner: makeRenderOwner(), type: 'TEXT', x: 2, y: 2, text: 'c' });
  assert.notEqual(second.id, first.id);
  assert.equal(manager.getState('hud').id, second.id);
});

test('unknown or immutable patch fields reject atomically', () => {
  const manager = new RenderManager();
  manager.attach();
  const snap = manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 0, y: 0, width: 1, height: 1 });
  assertRenderError(() => manager.update(snap.id, { id: 99 }), RENDER_ERROR_CODES.INVALID_PATCH_FIELD, 'id');
  assertRenderError(() => manager.update(snap.id, { name: 'x' }), RENDER_ERROR_CODES.INVALID_PATCH_FIELD, 'name');
  assertRenderError(() => manager.update(snap.id, { owner: {} }), RENDER_ERROR_CODES.INVALID_PATCH_FIELD, 'owner');
  assertRenderError(() => manager.update(snap.id, { type: 'CIRCLE' }), RENDER_ERROR_CODES.INVALID_PATCH_FIELD, 'type');
  assertRenderError(() => manager.update(snap.id, { nope: 1 }), RENDER_ERROR_CODES.INVALID_PATCH_FIELD, 'nope');
  const after = manager.getState(snap.id);
  assert.equal(after.x, 0);
  assert.equal(after.width, 1);
});

test('invalid patch values reject atomically and valid patch returns new frozen snapshot', () => {
  const manager = new RenderManager();
  manager.attach();
  const snap = manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 0, y: 0, width: 1, height: 1, fill: '#fff', stroke: null });
  assertRenderError(() => manager.update(snap.id, { width: 0 }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'width');
  assert.equal(manager.getState(snap.id).width, 1);

  const next = manager.update(snap.id, { x: 5, fill: null, stroke: '#000' });
  assert.notEqual(next, snap);
  assert.ok(Object.isFrozen(next));
  assert.equal(next.x, 5);
  assert.equal(next.fill, null);
  assert.equal(next.stroke, '#000');
  assert.equal(manager.getState(snap.id).x, 5);
  assert.equal(snap.x, 0);
});

test('invalid IMAGE source shape rejects; unavailable valid source is not a registration error', () => {
  const manager = new RenderManager();
  manager.attach();
  assertRenderError(() => manager.register({ owner: makeRenderOwner(), type: 'IMAGE', x: 0, y: 0, width: 1, height: 1, source: '' }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'source');
  assertRenderError(() => manager.register({ owner: makeRenderOwner(), type: 'IMAGE', x: 0, y: 0, width: 1, height: 1, source: 0 }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'source');
  assertRenderError(() => manager.register({ owner: makeRenderOwner(), type: 'IMAGE', x: 0, y: 0, width: 1, height: 1, source: -1 }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'source');
  assertRenderError(() => manager.register({ owner: makeRenderOwner(), type: 'IMAGE', x: 0, y: 0, width: 1, height: 1, source: null }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'source');

  const byName = manager.register({ owner: makeRenderOwner(), type: 'IMAGE', x: 0, y: 0, width: 1, height: 1, source: 'missing-asset' });
  const byId = manager.register({ owner: makeRenderOwner(), type: 'IMAGE', x: 0, y: 0, width: 1, height: 1, source: 42 });
  const handle = { kind: 'asset-handle' };
  const byHandle = manager.register({ owner: makeRenderOwner(), type: 'IMAGE', x: 0, y: 0, width: 1, height: 1, source: handle });
  assert.equal(byName.source, 'missing-asset');
  assert.equal(byId.source, 42);
  assert.equal(byHandle.source, handle);
});

test('shape renderables reject both fill and stroke null', () => {
  const manager = new RenderManager();
  manager.attach();
  assertRenderError(() => manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 0, y: 0, width: 1, height: 1, fill: null, stroke: null }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'fill');
  const snap = manager.register({ owner: makeRenderOwner(), type: 'CIRCLE', x: 0, y: 0, radius: 1, fill: '#fff', stroke: null });
  assertRenderError(() => manager.update(snap.id, { fill: null }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'fill');
  assert.equal(manager.getState(snap.id).fill, '#fff');
});
