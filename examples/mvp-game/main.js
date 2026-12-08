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

let pendingAction = null;
const controls = attachBrowserControls({
  windowObj: window,
  onPauseToggle: () => { pendingAction = 'pause'; },
  onRestart: () => { pendingAction = 'restart'; }
});

pauseBtn.addEventListener('click', () => { pendingAction = 'pause'; });
restartBtn.addEventListener('click', () => { pendingAction = 'restart'; });

game.engine.setUpdateHook(() => {
  const actions = controls.getActions();
  if (pendingAction) {
    actions.push(pendingAction);
    pendingAction = null;
  }
  game.step(actions);
  renderStatus();
});

renderStatus();
game.engine.start();
