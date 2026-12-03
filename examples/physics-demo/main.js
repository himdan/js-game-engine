import { Engine, PhysicsManager, PhysicsManagerState } from '../../src/index.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const statesView = document.querySelector('#states');
const collisionsView = document.querySelector('#collisions');
const diagnosticsView = document.querySelector('#diagnostics');
const eventsView = document.querySelector('#events');
const buttons = {
  step: document.querySelector('#step'),
  body: document.querySelector('#body'),
  release: document.querySelector('#release'),
  invalid: document.querySelector('#invalid'),
  pause: document.querySelector('#pause'),
  resume: document.querySelector('#resume'),
  dispose: document.querySelector('#dispose')
};

const physics = new PhysicsManager();
const engine = new Engine({ canvas, width: canvas.width, height: canvas.height });
engine.attachPhysics(physics);

const ownerA = { kind: 'wall' };
const ownerB = { kind: 'mover' };
const wall = physics.register('wall', ownerA, { type: 'rectangle', width: 80, height: 80 }, { x: 320, y: 120, bodyType: 'STATIC', mass: 10, restitution: 0.2 });
const mover = physics.register('mover', ownerB, { type: 'circle', radius: 20 }, { x: 80, y: 120, velocityX: 160, velocityY: 0, bodyType: 'DYNAMIC', mass: 1, restitution: 0.8 });
const events = [];

function log(msg) {
  events.unshift(msg);
  events.splice(8);
  eventsView.textContent = events.join('\n');
}

function snapshot(handle) {
  try { return physics.getState(handle); } catch (e) { return { id: handle.id, error: e.code }; }
}

function render() {
  const a = snapshot(wall);
  const b = snapshot(mover);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (!a.error) {
    const x = a.x - a.shape.width / 2;
    const y = a.y - a.shape.height / 2;
    ctx.fillStyle = 'rgba(96, 165, 250, 0.25)';
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, a.shape.width, a.shape.height);
    ctx.strokeRect(x, y, a.shape.width, a.shape.height);
  }

  if (!b.error) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.shape.radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.3)';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
  }

  statesView.textContent = JSON.stringify([a, b], null, 2);
  collisionsView.textContent = JSON.stringify(physics.collisions(), null, 2);
  diagnosticsView.textContent = JSON.stringify(physics.diagnostics, null, 2);
  const disposed = physics.state === PhysicsManagerState.DISPOSED;
  buttons.step.disabled = disposed;
  buttons.release.disabled = disposed;
  buttons.invalid.disabled = disposed;
  buttons.pause.disabled = disposed;
  buttons.resume.disabled = disposed;
  buttons.dispose.disabled = disposed;
}

buttons.step.addEventListener('click', () => { physics.step(0.016); log('step(0.016)'); render(); });
buttons.body.addEventListener('click', () => {
  try {
    const s = physics.getState(mover);
    const next = s.bodyType === 'DYNAMIC' ? 'KINEMATIC' : 'DYNAMIC';
    physics.setBody(mover, { bodyType: next });
    log(`mover bodyType=${next}`);
  } catch (e) { log(`setBody failed: ${e.code}`); }
  render();
});
buttons.release.addEventListener('click', () => {
  try { physics.release(mover); log('released mover'); } catch (e) { log(`release failed: ${e.code}`); }
  render();
});
buttons.invalid.addEventListener('click', () => {
  try { physics.step(0); } catch (e) { log(`invalid step: ${e.code}/${e.field}`); }
  render();
});
buttons.pause.addEventListener('click', () => { engine.pause(); log(`engine paused, physics=${physics.state}`); render(); });
buttons.resume.addEventListener('click', () => { engine.resume(); log(`engine resumed, physics=${physics.state}`); render(); });
buttons.dispose.addEventListener('click', () => { engine.dispose(); log(`disposed, physics=${physics.state}`); render(); });

engine.setRenderHook(() => render());
await engine.initialize();
engine.start();
log('ready');
render();
