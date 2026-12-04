import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Engine, RenderManager, RENDER_ERROR_CODES, Scene, SceneManager } from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';
import { makeRenderOwner } from '../fakes/render-fixtures.js';

function harness({ renderer } = {}) {
  const surface = new FakeRenderingSurface();
  const scheduler = new FakeFrameScheduler();
  const r = renderer ?? new FakeRenderer();
  const documentObject = new FakeDocument({ elements: new Map([['#game', surface]]) });
  const engine = new Engine({ canvas: '#game' }, { document: documentObject, clock: new FakeClock(0), scheduler, renderer: r, logger: { debug() {} } });
  return { engine, scheduler, renderer: r, surface };
}

test('render manager integrates with engine lifecycle and hook order', async () => {
  const { engine, scheduler, renderer } = harness();
  const scenes = new SceneManager();
  const render = new RenderManager();
  const events = [];
  scenes.register(new Scene('main', { onRender() { events.push('scene'); } }));
  render.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 0, y: 0, width: 10, height: 10 });
  const originalBegin = renderer.beginFrame.bind(renderer);
  renderer.beginFrame = (bg) => { events.push('begin'); originalBegin(bg); };
  renderer.drawRectangle = (cmd) => { events.push('draw'); renderer.drawCalls.push({ type: 'rectangle', command: cmd }); };
  const originalEnd = renderer.endFrame.bind(renderer);
  renderer.endFrame = () => { events.push('end'); originalEnd(); };

  engine.attachScenes(scenes);
  engine.attachRender(render);
  engine.setRenderHook(() => events.push('hook'));
  await engine.initialize();
  scenes.activate('main');
  engine.start();
  await scheduler.flush(16.67);

  assert.deepEqual(events, ['begin', 'scene', 'draw', 'hook', 'end']);
  assert.equal(engine.render, render);
  assert.equal(Object.prototype.hasOwnProperty.call(engine.info, 'render'), false);
});

test('invalid resize is rejected atomically and dimensions unchanged', async () => {
  const { engine, renderer } = harness();
  await engine.initialize();
  const beforeWidth = engine.config.width;
  const beforeHeight = engine.config.height;
  const resizeCalls = renderer.resizeCalls.length;
  assert.throws(() => engine.resize(0, 100), (e) => e?.code === RENDER_ERROR_CODES.INVALID_RESIZE_VALUE && e.field === 'width' && e.phase === 'resize');
  assert.throws(() => engine.resize(100, -1), (e) => e?.code === RENDER_ERROR_CODES.INVALID_RESIZE_VALUE && e.field === 'height' && e.phase === 'resize');
  assert.throws(() => engine.resize(Number.NaN, 100), (e) => e?.code === RENDER_ERROR_CODES.INVALID_RESIZE_VALUE);
  assert.equal(engine.config.width, beforeWidth);
  assert.equal(engine.config.height, beforeHeight);
  assert.equal(renderer.resizeCalls.length, resizeCalls);
});

test('render manager lifecycle follows engine pause/resume/stop/dispose and render hook is contained', async () => {
  const { engine, scheduler } = harness();
  const render = new RenderManager();
  engine.attachRender(render);
  await engine.initialize();
  assert.equal(render.state, 'ACTIVE');

  engine.start();
  engine.pause();
  assert.equal(render.state, 'SUSPENDED');
  engine.resume();
  assert.equal(render.state, 'ACTIVE');

  engine.setRenderHook(() => { throw new Error('boom'); });
  assert.throws(() => scheduler.flush(16.67), (e) => e?.code === 'RUNTIME_FAILURE' && e.phase === 'render');
  assert.equal(engine.lastError?.code, 'RUNTIME_FAILURE');
  assert.equal(scheduler.pendingCount, 0);

  engine.stop();
  assert.equal(render.state, 'SUSPENDED');
  await engine.dispose();
  assert.equal(render.state, 'DISPOSED');
  assert.ok(Object.isFrozen(render.diagnostics));
});
