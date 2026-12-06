import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Engine, EntityManager, Scene, SceneManager } from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';

function makeEngine() {
  const surface = new FakeRenderingSurface();
  surface.width = 100;
  surface.height = 100;
  return new Engine(
    { canvas: '#game' },
    {
      document: new FakeDocument({ elements: new Map([['#game', surface]]) }),
      clock: new FakeClock(0),
      scheduler: new FakeFrameScheduler(),
      renderer: new FakeRenderer(),
      logger: { debug() {} }
    }
  );
}

test('scene suspend/resume and engine pause/resume do not mutate entity active state', async () => {
  const engine = makeEngine();
  const entities = new EntityManager();
  const scenes = new SceneManager();
  engine.attachEntities(entities);
  engine.attachScenes(scenes);
  await engine.initialize();
  const entity = entities.createEntity();
  entities.setActive(entity, false);
  scenes.register(new Scene('a', { onEnter() {}, onUpdate() {}, onRender() {}, onExit() {}, onDispose() {} }));
  scenes.register(new Scene('b', { onEnter() {}, onUpdate() {}, onRender() {}, onExit() {}, onDispose() {} }));
  scenes.activate('a');
  assert.equal(entities.isActive(entity), false);
  scenes.activate('b');
  assert.equal(entities.isActive(entity), false);
  engine.start();
  engine.pause();
  assert.equal(entities.isActive(entity), false);
  engine.resume();
  assert.equal(entities.isActive(entity), false);
  engine.stop();
  assert.equal(entities.isActive(entity), false);
});

test('destroyed and disposed activation operations reject with stable codes', async () => {
  const engine = makeEngine();
  const entities = new EntityManager();
  engine.attachEntities(entities);
  await engine.initialize();
  const entity = entities.createEntity();
  entities.destroyEntity(entity);
  assert.throws(() => entities.setActive(entity, true), (e) => e.code === 'ENTITY_DESTROYED' && e.phase === 'setActive');
  engine.dispose();
  assert.throws(() => entities.isActive('e1'), (e) => e.code === 'MANAGER_DISPOSED');
  assert.ok(Object.isFrozen(entities.diagnostics));
});
