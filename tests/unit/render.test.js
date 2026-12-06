import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Canvas2DRenderer, RenderManager, RenderManagerState } from '../../src/index.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';
import { makeRenderOwner } from '../fakes/render-fixtures.js';

test('renderer backend contract: frame order, primitive draw, and disposal', async () => {
  const renderer = new FakeRenderer();
  const surface = new FakeRenderingSurface();
  await renderer.initialize(surface, { width: 100, height: 50 });
  renderer.beginFrame('#000');
  renderer.drawRectangle({ kind: 'rectangle', order: 1, x: 0, y: 0, width: 10, height: 10, fill: '#fff', stroke: null, lineWidth: 1 });
  renderer.endFrame();
  renderer.dispose();
  assert.deepEqual(renderer.beginFrameCalls, ['#000']);
  assert.equal(renderer.drawCalls.length, 1);
  assert.equal(renderer.drawCalls[0].type, 'rectangle');
  assert.equal(renderer.endFrameCalls, 1);
  assert.equal(renderer.disposeCalls, 1);
});

test('Canvas2DRenderer draw primitives execute without throwing', async () => {
  const surface = new FakeRenderingSurface();
  const renderer = new Canvas2DRenderer();
  await renderer.initialize(surface, { width: 100, height: 50 });
  renderer.beginFrame('#111');
  renderer.drawRectangle({ x: 1, y: 2, width: 3, height: 4, fill: '#f00', stroke: '#0f0', lineWidth: 2 });
  renderer.drawCircle({ x: 5, y: 6, radius: 7, fill: '#00f', stroke: null, lineWidth: 1 });
  renderer.drawText({ x: 8, y: 9, text: 'hi', font: '10px sans-serif', color: '#fff', align: 'left', baseline: 'alphabetic', maxWidth: null });
  renderer.endFrame();
  assert.ok(true);
});

test('RenderManager register/getState/update/release produce frozen snapshots and retire ids', () => {
  const manager = new RenderManager();
  manager.attach();
  const snap = manager.register({ name: 'box', owner: makeRenderOwner('o1'), type: 'RECTANGLE', x: 1, y: 2, width: 3, height: 4 });
  assert.ok(Object.isFrozen(snap));
  assert.equal(snap.id, 1);
  assert.equal(snap.name, 'box');

  const got = manager.getState(1);
  assert.ok(Object.isFrozen(got));
  assert.deepEqual(got, snap);

  const updated = manager.update('box', { x: 10, layer: 2 });
  assert.ok(Object.isFrozen(updated));
  assert.equal(updated.x, 10);
  assert.equal(updated.layer, 2);
  assert.equal(snap.x, 1);

  const released = manager.release(1);
  assert.equal(released, null);
  assert.throws(() => manager.getState(1), (e) => e.code === 'RENDERABLE_RELEASED');
  assert.throws(() => manager.update(1, { x: 2 }), (e) => e.code === 'RENDERABLE_RELEASED');

  const next = manager.register({ owner: makeRenderOwner('o2'), type: 'CIRCLE', x: 0, y: 0, radius: 1 });
  assert.equal(next.id, 2);
});

test('a returned snapshot works as a manager-owned opaque target handle', () => {
  const manager = new RenderManager();
  manager.attach();
  const handle = manager.register({ name: 'box', owner: makeRenderOwner('o1'), type: 'RECTANGLE', x: 1, y: 2, width: 3, height: 4 });

  const got = manager.getState(handle);
  assert.equal(got.id, handle.id);
  assert.equal(got.name, 'box');

  const updated = manager.update(handle, { x: 10 });
  assert.equal(updated.x, 10);
  assert.equal(manager.getState(handle).x, 10);
  assert.equal(handle.x, 1);

  assert.equal(manager.release(handle), null);
  assert.throws(() => manager.getState(handle), (e) => e.code === 'RENDERABLE_RELEASED');
});

test('RenderManager renderFrame draws primitives in deterministic order', () => {
  const renderer = new FakeRenderer();
  const manager = new RenderManager();
  manager.attach();
  manager.register({ owner: makeRenderOwner('a'), type: 'RECTANGLE', x: 0, y: 0, width: 10, height: 10, layer: 1 });
  manager.register({ owner: makeRenderOwner('b'), type: 'CIRCLE', x: 1, y: 1, radius: 5, layer: 0 });
  manager.renderFrame(renderer);
  assert.deepEqual(renderer.drawCalls.map((c) => c.type), ['circle', 'rectangle']);
});

test('invalid resize is rejected atomically', async () => {
  const surface = new FakeRenderingSurface();
  const renderer = new Canvas2DRenderer();
  await renderer.initialize(surface, { width: 100, height: 50 });
  renderer.resize(100, 50);
  assert.throws(() => renderer.resize(0, 10));
  assert.equal(surface.width, 100);
  assert.equal(surface.height, 50);
});

test('Canvas2DRenderer applies opacity and draws sprite frames', async () => {
  const surface = new FakeRenderingSurface();
  const renderer = new Canvas2DRenderer();
  await renderer.initialize(surface, { width: 100, height: 50 });
  renderer.beginFrame('#000');
  renderer.drawRectangle({ x: 1, y: 2, width: 3, height: 4, fill: '#f00', stroke: null, lineWidth: 1, opacity: 0.5, rotation: 0 });
  renderer.drawSprite({ x: 10, y: 10, width: 16, height: 16, source: { image: {} }, frameX: 1, frameY: 2, frameWidth: 3, frameHeight: 4, opacity: 0.25, rotation: 0 });
  assert.equal(surface.fillRectCalls.at(-1).globalAlpha, 0.5);
  assert.equal(surface.imageCalls.at(-1).globalAlpha, 0.25);
  assert.deepEqual(surface.imageCalls.at(-1).args.slice(1), [1, 2, 3, 4, 10, 10, 16, 16]);
});
