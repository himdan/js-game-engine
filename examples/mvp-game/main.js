import { createMvpGame } from './game.js';
import { attachBrowserControls, createBrowserCapabilities } from './capabilities.js';

const status = document.getElementById('status');
const pauseBtn = document.getElementById('pause');
const restartBtn = document.getElementById('restart');

const game = await createMvpGame({
  engineConfig: { canvas: '#game', width: 320, height: 180, autoStart: false, backgroundBehavior: 'continue' },
  engineDeps: {},
  capabilities: createBrowserCapabilities()
});

function renderStatus() {
  const s = game.getState();
  status.textContent = `status=${s.status} score=${s.score} remaining=${s.remaining} frame=${s.frame}\nlastEvent=${s.lastEvent ? JSON.stringify(s.lastEvent) : 'none'}`;
}

const controls = attachBrowserControls({
  windowObj: window,
  onPauseToggle: () => { game.step(['pause']); renderStatus(); },
  onRestart: () => { game.step(['restart']); renderStatus(); }
});

pauseBtn.addEventListener('click', () => { game.step(['pause']); renderStatus(); });
restartBtn.addEventListener('click', () => { game.step(['restart']); renderStatus(); });

function loop() {
  game.step(controls.getActions());
  renderStatus();
  requestAnimationFrame(loop);
}
renderStatus();
requestAnimationFrame(loop);
