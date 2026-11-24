import { Engine } from '../../src/index.js';

const status = document.querySelector('#status');
const buttons = ['initialize', 'start', 'pause', 'resume', 'stop', 'dispose'].map((id) => ({
  id,
  element: document.querySelector(`#${id}`)
}));

let engine = null;

function report() {
  if (!engine) {
    status.textContent = 'Not initialized';
    return;
  }
  const info = engine.info;
  status.textContent = [
    `state: ${info.state}`,
    `frames: ${info.frameNumber}`,
    `delta: ${info.deltaTime.toFixed(4)}s`,
    `elapsed: ${info.elapsedRuntime.toFixed(3)}s`,
    `fps: ${info.fps.toFixed(1)}`,
    `target: ${info.targetFPS}`,
    `surface: ${info.canvasWidth}x${info.canvasHeight}`,
    engine.lastError ? `last error: ${engine.lastError.code} (${engine.lastError.phase})` : ''
  ]
    .filter(Boolean)
    .join('\n');
}

function run(action) {
  try {
    action();
  } catch (error) {
    status.textContent = `${error.name}: ${error.code ?? ''} ${error.message}`;
  }
  report();
}

const actions = {
  initialize: async () => {
    engine = new Engine({ canvas: '#game', width: 320, height: 180 });
    engine.setUpdateHook(() => report());
    await engine.initialize();
  },
  start: () => engine.start(),
  pause: () => engine.pause(),
  resume: () => engine.resume(),
  stop: () => engine.stop(),
  dispose: () => engine.dispose()
};

for (const button of buttons) {
  button.element.addEventListener('click', async () => {
    try {
      const action = actions[button.id];
      if (button.id === 'initialize') {
        await action();
      } else {
        run(action);
      }
    } catch (error) {
      status.textContent = `${error.name}: ${error.code ?? ''} ${error.message}`;
    }
    report();
  });
}

report();
