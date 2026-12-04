import {
  Engine,
  RenderManager,
  RenderManagerState,
  RenderableType,
  RenderSpace,
  Scene,
  SceneManager
} from '../../src/index.js';

const canvas = document.querySelector('#game');
const statesView = document.querySelector('#states');
const diagnosticsView = document.querySelector('#diagnostics');
const eventsView = document.querySelector('#events');
const buttons = {
  move: document.querySelector('#move'),
  hide: document.querySelector('#hide'),
  layer: document.querySelector('#layer'),
  invalid: document.querySelector('#invalid'),
  resize: document.querySelector('#resize'),
  badresize: document.querySelector('#badresize'),
  pause: document.querySelector('#pause'),
  resume: document.querySelector('#resume'),
  dispose: document.querySelector('#dispose')
};

const engine = new Engine({ canvas, width: canvas.width, height: canvas.height, backgroundColor: '#0b1220' });
const render = new RenderManager();
const scenes = new SceneManager();
engine.attachRender(render);
engine.attachScenes(scenes);

const owner = { kind: 'demo' };
const box = render.register({
  name: 'box',
  owner,
  type: RenderableType.RECTANGLE,
  space: RenderSpace.WORLD,
  x: 100,
  y: 90,
  width: 60,
  height: 40,
  fill: '#60a5fa',
  stroke: '#bfdbfe',
  lineWidth: 2,
  layer: 0,
  zIndex: 1
});
const circle = render.register({
  name: 'circle',
  owner,
  type: RenderableType.CIRCLE,
  space: RenderSpace.WORLD,
  x: 250,
  y: 120,
  radius: 30,
  fill: '#f59e0b',
  stroke: null
});
const text = render.register({
  name: 'hud',
  owner,
  type: RenderableType.TEXT,
  space: RenderSpace.SCREEN,
  x: 16,
  y: 24,
  text: 'Rendering demo - SCREEN text',
  font: '16px sans-serif',
  color: '#e5e7eb'
});
const missingImage = render.register({
  name: 'missing-image',
  owner,
  type: RenderableType.IMAGE,
  space: RenderSpace.SCREEN,
  x: 16,
  y: 44,
  width: 120,
  height: 40,
  source: 'not-loaded'
});

const events = [];
function log(message) {
  events.unshift(message);
  events.splice(8);
  eventsView.textContent = events.join('\n');
}

function updateViews() {
  statesView.textContent = JSON.stringify(
    [box, circle, text, missingImage].map((handle) => {
      try { return render.getState(handle); } catch (error) { return { id: handle.id, error: error.code }; }
    }),
    null,
    2
  );
  diagnosticsView.textContent = JSON.stringify(render.diagnostics, null, 2);
  const disposed = render.state === RenderManagerState.DISPOSED;
  Object.values(buttons).forEach((button) => { button.disabled = disposed; });
}

scenes.register(new Scene('main', {
  onRender() {
    const state = render.getState(circle);
    if (state.visible) render.update(circle, { x: 250 + Math.sin(Date.now() / 700) * 40 });
  }
}));

buttons.move.addEventListener('click', () => {
  const state = render.getState(box);
  render.update(box, { x: state.x + 20, zIndex: state.zIndex + 1 });
  log('box moved and zIndex raised');
  updateViews();
});
buttons.hide.addEventListener('click', () => {
  const state = render.getState(circle);
  render.update(circle, { visible: !state.visible });
  log(`circle visible=${!state.visible}`);
  updateViews();
});
buttons.layer.addEventListener('click', () => {
  render.update(text, { layer: render.getState(text).layer === 0 ? 1 : 0 });
  log('HUD layer toggled');
  updateViews();
});
buttons.invalid.addEventListener('click', () => {
  try { render.update(box, { width: 0 }); } catch (error) { log(`invalid patch: ${error.code}/${error.field}`); }
  updateViews();
});
buttons.resize.addEventListener('click', () => {
  engine.resize(480, 270);
  log('resize(480,270)');
  updateViews();
});
buttons.badresize.addEventListener('click', () => {
  try { engine.resize(0, 100); } catch (error) { log(`invalid resize: ${error.code}/${error.field}`); }
  updateViews();
});
buttons.pause.addEventListener('click', () => { engine.pause(); log(`engine paused, render=${render.state}`); updateViews(); });
buttons.resume.addEventListener('click', () => { engine.resume(); log(`engine resumed, render=${render.state}`); updateViews(); });
buttons.dispose.addEventListener('click', () => { engine.dispose(); log(`disposed, render=${render.state}`); updateViews(); });

await engine.initialize();
scenes.activate('main');
engine.start();
log('ready');
updateViews();
