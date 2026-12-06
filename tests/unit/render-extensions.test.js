import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RenderManager, RENDER_ERROR_CODES } from '../../src/index.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderAssetManager, makeRenderOwner } from '../fakes/render-fixtures.js';

function assertRenderError(fn, code, field) {
  assert.throws(fn, (error) => {
    assert.equal(error.name, 'RenderError');
    assert.equal(error.code, code);
    if (field !== undefined) assert.equal(error.field, field);
    assert.ok(Object.isFrozen(error.details));
    return true;
  });
}

test('register accepts extended defaults and exposes additive snapshot fields', () => {
  const manager = new RenderManager();
  manager.attach();
  const snap = manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 0, y: 0, width: 10, height: 20 });
  assert.equal(snap.opacity, 1);
  assert.equal(snap.scaleX, 1);
  assert.equal(snap.scaleY, 1);
  assert.equal(snap.rotation, 0);
  assert.ok(Object.isFrozen(snap));
});

test('register/update validate extended fields and reject atomically', () => {
  const manager = new RenderManager();
  manager.attach();
  const snap = manager.register({ owner: makeRenderOwner(), type: 'CIRCLE', x: 0, y: 0, radius: 5 });
  assertRenderError(() => manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 0, y: 0, width: 1, height: 1, opacity: 2 }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'opacity');
  assertRenderError(() => manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 0, y: 0, width: 1, height: 1, scaleX: 0 }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'scaleX');
  assertRenderError(() => manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 0, y: 0, width: 1, height: 1, rotation: Infinity }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'rotation');
  assertRenderError(() => manager.update(snap.id, { opacity: -0.1 }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'opacity');
  assertRenderError(() => manager.update(snap.id, { scaleY: -1 }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'scaleY');
  const after = manager.getState(snap.id);
  assert.equal(after.opacity, 1);
  assert.equal(after.scaleX, 1);
  assert.equal(after.scaleY, 1);
  assert.equal(after.rotation, 0);
});

test('extended fields patch successfully and commands include them', () => {
  const manager = new RenderManager();
  manager._state = 'ACTIVE';
  const renderer = new FakeRenderer();
  const snap = manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 1, y: 2, width: 10, height: 20, opacity: 0.5, scaleX: 2, scaleY: 3, rotation: Math.PI / 2 });
  manager.renderFrame(renderer);
  const cmd = renderer.drawCalls[0].command;
  assert.equal(cmd.opacity, 0.5);
  assert.equal(cmd.scaleX, 2);
  assert.equal(cmd.scaleY, 3);
  assert.equal(cmd.rotation, Math.PI / 2);
  assert.equal(cmd.width, 20);
  assert.equal(cmd.height, 60);
  const updated = manager.update(snap.id, { opacity: 0.25, rotation: 0 });
  assert.equal(updated.opacity, 0.25);
  assert.equal(updated.rotation, 0);
  assert.equal(snap.opacity, 0.5);
});

test('SPRITE registers, snapshots, patches frame fields, and draws when source resolves', () => {
  const manager = new RenderManager();
  manager._state = 'ACTIVE';
  const assets = new FakeRenderAssetManager();
  const handle = assets.registerAsset({ id: 1, name: 'sheet', state: 'LOADED', handle: { image: { tag: 'img' } } });
  manager.setAssetManager(assets);
  const renderer = new FakeRenderer();
  const snap = manager.register({
    owner: makeRenderOwner(), type: 'SPRITE', x: 5, y: 6, width: 32, height: 32,
    source: handle, frameX: 16, frameY: 0, frameWidth: 16, frameHeight: 16
  });
  assert.equal(snap.type, 'SPRITE');
  assert.equal(snap.frameX, 16);
  assert.equal(snap.frameWidth, 16);
  manager.renderFrame(renderer);
  assert.equal(renderer.drawCalls.length, 1);
  assert.equal(renderer.drawCalls[0].type, 'sprite');
  assert.deepEqual(
    {
      frameX: renderer.drawCalls[0].command.frameX,
      frameY: renderer.drawCalls[0].command.frameY,
      frameWidth: renderer.drawCalls[0].command.frameWidth,
      frameHeight: renderer.drawCalls[0].command.frameHeight
    },
    { frameX: 16, frameY: 0, frameWidth: 16, frameHeight: 16 }
  );
  const updated = manager.update(snap.id, { frameX: 32, opacity: 0.75 });
  assert.equal(updated.frameX, 32);
  assert.equal(updated.opacity, 0.75);
});

test('SPRITE invalid frame/source rejects atomically; unresolved valid source skips', () => {
  const manager = new RenderManager();
  manager.attach();
  manager._state = 'ACTIVE';
  const owner = makeRenderOwner();
  assertRenderError(() => manager.register({ owner, type: 'SPRITE', x: 0, y: 0, width: 1, height: 1, source: 'a', frameX: -1, frameY: 0, frameWidth: 1, frameHeight: 1 }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'frameX');
  assertRenderError(() => manager.register({ owner, type: 'SPRITE', x: 0, y: 0, width: 1, height: 1, source: 'a', frameX: 0, frameY: 0, frameWidth: 0, frameHeight: 1 }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'frameWidth');
  assertRenderError(() => manager.register({ owner, type: 'SPRITE', x: 0, y: 0, width: 1, height: 1, source: '', frameX: 0, frameY: 0, frameWidth: 1, frameHeight: 1 }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'source');
  assert.equal(manager.diagnostics.renderableCount, 0);

  const snap = manager.register({ owner, type: 'SPRITE', x: 0, y: 0, width: 1, height: 1, source: 'missing', frameX: 0, frameY: 0, frameWidth: 1, frameHeight: 1 });
  const renderer = new FakeRenderer();
  manager.renderFrame(renderer);
  assert.equal(renderer.drawCalls.length, 0);
  assert.equal(manager.diagnostics.skippedLastFrame, 1);
  assertRenderError(() => manager.update(snap.id, { frameWidth: 0 }), RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'frameWidth');
  assert.equal(manager.getState(snap.id).frameWidth, 1);
});
