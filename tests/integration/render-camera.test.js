import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CameraManager, EntityManager, RenderManager } from '../../src/index.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderCameraManager, makeRenderOwner } from '../fakes/render-fixtures.js';

test('WORLD renderables follow active camera and SCREEN renderables remain fixed', () => {
  const renderer = new FakeRenderer();
  const manager = new RenderManager();
  manager._state = 'ACTIVE';
  const camera = new FakeRenderCameraManager();
  camera.setActiveCameraState({ position: { x: 10, y: 0 }, rotation: 0, zoom: 2, viewport: { width: 100, height: 100 } });
  manager.setCameraManager(camera);
  manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 10, y: 0, width: 10, height: 10, space: 'WORLD' });
  manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 5, y: 6, width: 10, height: 10, space: 'SCREEN' });
  manager.renderFrame(renderer);
  const world = renderer.drawCalls[0].command;
  const screen = renderer.drawCalls[1].command;
  assert.equal(world.x, 50);
  assert.equal(world.y, 50);
  assert.equal(world.width, 20);
  assert.equal(screen.x, 5);
  assert.equal(screen.y, 6);
  assert.equal(screen.width, 10);
});

test('WORLD renderables fall back to identity when no active camera', () => {
  const renderer = new FakeRenderer();
  const manager = new RenderManager();
  manager._state = 'ACTIVE';
  manager.setCameraManager(new FakeRenderCameraManager());
  manager.register({ owner: makeRenderOwner(), type: 'CIRCLE', x: 3, y: 4, radius: 2, space: 'WORLD' });
  manager.renderFrame(renderer);
  assert.deepEqual(
    {
      x: renderer.drawCalls[0].command.x,
      y: renderer.drawCalls[0].command.y,
      radius: renderer.drawCalls[0].command.radius,
      opacity: renderer.drawCalls[0].command.opacity,
      scaleX: renderer.drawCalls[0].command.scaleX,
      scaleY: renderer.drawCalls[0].command.scaleY,
      rotation: renderer.drawCalls[0].command.rotation
    },
    { x: 3, y: 4, radius: 2, opacity: 1, scaleX: 1, scaleY: 1, rotation: 0 }
  );
});

test('RenderManager resolves real CameraManager active camera state', () => {
  const entities = new EntityManager();
  entities.attach();
  const cameras = new CameraManager();
  cameras.attach();
  entities.attachCameraObserver(cameras);
  cameras._entityObserver = entities;
  const owner = entities.createEntity();
  const camera = cameras.register(owner);
  cameras.setPosition(camera, 10, 0);
  cameras.setZoom(camera, 2);
  cameras.setViewport(camera, 100, 100);
  cameras.setActive(camera);

  const renderer = new FakeRenderer();
  const manager = new RenderManager();
  manager._state = 'ACTIVE';
  manager.setCameraManager(cameras);
  manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 10, y: 0, width: 10, height: 10, space: 'WORLD' });
  manager.register({ owner: makeRenderOwner(), type: 'TEXT', x: 5, y: 6, text: 'HUD', space: 'SCREEN' });
  manager.renderFrame(renderer);

  assert.equal(renderer.drawCalls[0].command.x, 50);
  assert.equal(renderer.drawCalls[0].command.y, 50);
  assert.equal(renderer.drawCalls[1].command.x, 5);
  assert.equal(renderer.drawCalls[1].command.y, 6);
});
