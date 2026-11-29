import { Engine, LifecycleState, ManagerState, Scene, SceneManager } from '../../src/index.js';

const canvas = document.querySelector('#game');
const context = canvas.getContext('2d');
const eventsView = document.querySelector('#events');
const diagnosticsView = document.querySelector('#diagnostics');
const statusView = document.querySelector('#status');

const events = [];
function log(message) {
  events.push(message);
  if (events.length > 12) {
    events.shift();
  }
  eventsView.textContent = events.join('\n');
}

/** One injected callback set per scene; no game-specific code lives in the engine. */
function createScene(name, color) {
  const data = { updates: 0 };
  return new Scene(name, {
    onEnter: (timing, scene) => {
      data.updates = 0;
      log(`${scene.name}: onEnter (frame ${timing?.frameNumber ?? 'none'})`);
    },
    onExit: (timing, scene) => log(`${scene.name}: onExit`),
    onUpdate: (timing, scene) => {
      data.updates += 1;
    },
    onRender: (timing, scene) => {
      context.fillStyle = color;
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#ffffff';
      context.font = '24px system-ui, sans-serif';
      context.fillText(`Scene: ${scene.name}`, 24, 48);
      context.font = '16px system-ui, sans-serif';
      context.fillText(
        `frame ${timing.frameNumber} | updates in scene: ${data.updates} | state: ${scene.state}`,
        24,
        80
      );
    },
    onDispose: (timing, scene) => log(`${scene.name}: onDispose`)
  });
}

const manager = new SceneManager();
const engine = new Engine({ canvas, width: canvas.width, height: canvas.height });

// Registration is possible while detached; the engine attaches the manager on initialize().
const title = createScene('title', '#334266');
const play = createScene('play', '#2d6a4f');
manager.register(title);
manager.register(play);
engine.attachScenes(manager);
log(`registered: ${manager.sceneNames.join(', ')}`);

engine.setUpdateHook(() => {});
engine.setRenderHook(() => {
  diagnosticsView.textContent = JSON.stringify(engine.scenes.diagnostics, null, 2);
  statusView.textContent =
    `engine=${engine.state} manager=${manager.state} ` +
    `active=${manager.activeScene ?? 'none'} title=${title.state} play=${play.state}`;
});

await engine.initialize();
manager.activate('title');
engine.start();

function activate(name) {
  if (manager.state === ManagerState.ACTIVE) {
    try {
      manager.activate(name);
    } catch (error) {
      log(`${name}: ${error.code}`);
    }
  }
}

document.querySelector('#activate-title').addEventListener('click', () => activate('title'));
document.querySelector('#activate-play').addEventListener('click', () => activate('play'));
document.querySelector('#pause').addEventListener('click', () => engine.pause());
document.querySelector('#resume').addEventListener('click', () => {
  if (engine.state === LifecycleState.PAUSED) {
    engine.resume();
  }
});
document.querySelector('#dispose-play').addEventListener('click', () => {
  if (manager.state !== ManagerState.DISPOSED) {
    manager.disposeScene('play');
  }
});
document.querySelector('#dispose').addEventListener('click', () => {
  if (engine.state !== LifecycleState.DISPOSED) {
    engine.dispose();
    statusView.textContent =
      `engine=${engine.state} manager=${manager.state} ` +
      `active=${manager.activeScene ?? 'none'} title=${title.state} play=${play.state}`;
    log('engine disposed; diagnostics remain readable');
  }
});

// Keep the state line current when the engine is paused or the tab becomes hidden.
document.addEventListener('visibilitychange', () => {
  statusView.textContent =
    `engine=${engine.state} manager=${manager.state} ` +
    `active=${manager.activeScene ?? 'none'} title=${title.state} play=${play.state}`;
});
