import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RenderManager } from '../../src/index.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderCameraManager, makeRenderOwner } from '../fakes/render-fixtures.js';

test('renderables sort by layer, zIndex, then stable registration order', () => {
  const manager = new RenderManager();
  manager._state = 'ACTIVE';
  const renderer = new FakeRenderer();
  manager.register({ owner: makeRenderOwner('a'), type: 'RECTANGLE', x: 0, y: 0, width: 1, height: 1, layer: 0, zIndex: 5 });
  manager.register({ owner: makeRenderOwner('b'), type: 'RECTANGLE', x: 0, y: 0, width: 1, height: 1, layer: 0, zIndex: 1 });
  manager.register({ owner: makeRenderOwner('c'), type: 'RECTANGLE', x: 0, y: 0, width: 1, height: 1, layer: -1, zIndex: 10 });
  manager.register({ owner: makeRenderOwner('d'), type: 'RECTANGLE', x: 0, y: 0, width: 1, height: 1, layer: 0, zIndex: 1 });
  manager.renderFrame(renderer);
  assert.deepEqual(renderer.drawCalls.map((c) => c.command.order), [3, 2, 4, 1]);
});

test('invisible renderables are excluded from drawn and skipped counts', () => {
  const manager = new RenderManager();
  manager._state = 'ACTIVE';
  const renderer = new FakeRenderer();
  manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 0, y: 0, width: 1, height: 1, visible: false });
  manager.register({ owner: makeRenderOwner(), type: 'IMAGE', x: 0, y: 0, width: 1, height: 1, source: 'missing', visible: false });
  manager.renderFrame(renderer);
  assert.equal(manager.diagnostics.drawnLastFrame, 0);
  assert.equal(manager.diagnostics.skippedLastFrame, 0);
  assert.equal(renderer.drawCalls.length, 0);
});

test('WORLD renderables use 006 projection and identity fallback without active camera', () => {
  const manager = new RenderManager();
  manager._state = 'ACTIVE';
  const renderer = new FakeRenderer();
  manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 10, y: 20, width: 4, height: 6, space: 'WORLD' });
  manager.renderFrame(renderer);
  assert.deepEqual(
    {
      x: renderer.drawCalls[0].command.x,
      y: renderer.drawCalls[0].command.y,
      width: renderer.drawCalls[0].command.width,
      height: renderer.drawCalls[0].command.height,
      opacity: renderer.drawCalls[0].command.opacity,
      scaleX: renderer.drawCalls[0].command.scaleX,
      scaleY: renderer.drawCalls[0].command.scaleY,
      rotation: renderer.drawCalls[0].command.rotation
    },
    { x: 10, y: 20, width: 4, height: 6, opacity: 1, scaleX: 1, scaleY: 1, rotation: 0 }
  );

  const camera = new FakeRenderCameraManager();
  camera.setActiveCameraState({ position: { x: 5, y: -2 }, rotation: Math.PI / 2, zoom: 2, viewport: { width: 100, height: 80 } });
  manager.setCameraManager(camera);
  const renderer2 = new FakeRenderer();
  manager.register({ owner: makeRenderOwner(), type: 'CIRCLE', x: 7, y: 1, radius: 3, space: 'WORLD' });
  manager.renderFrame(renderer2);
  // 006 formula: offset = rotate(-r, P-C), screen = viewport/2 + z*offset
  // P-C = (2,3), r=90deg, -r=-90deg => (3,-2), zoom 2 => (6,-4), center (50,40) => (56,36)
  assert.equal(renderer2.drawCalls[1].command.x, 56);
  assert.equal(renderer2.drawCalls[1].command.y, 36);
  assert.equal(renderer2.drawCalls[1].command.radius, 6);
});

test('missing/unresolved valid IMAGE sources are skipped and counted, not errors', () => {
  const manager = new RenderManager();
  manager._state = 'ACTIVE';
  const renderer = new FakeRenderer();
  manager.register({ owner: makeRenderOwner(), type: 'IMAGE', x: 0, y: 0, width: 10, height: 10, source: 'missing' });
  manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 1, y: 1, width: 2, height: 2 });
  manager.renderFrame(renderer);
  assert.equal(renderer.drawCalls.length, 1);
  assert.equal(renderer.drawCalls[0].type, 'rectangle');
  assert.equal(manager.diagnostics.drawnLastFrame, 1);
  assert.equal(manager.diagnostics.skippedLastFrame, 1);
});
