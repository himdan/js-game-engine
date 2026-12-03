import {
  ASSET_ERROR_CODES,
  AssetManager,
  AssetManagerState,
  AssetState,
  Engine,
  LifecycleState
} from '../../src/index.js';

const canvas = document.querySelector('#game');
const context = canvas.getContext('2d');
const statesView = document.querySelector('#states');
const diagnosticsView = document.querySelector('#diagnostics');
const eventsView = document.querySelector('#events');
const statusView = document.querySelector('#status');

const buttons = {
  request: document.querySelector('#request'),
  complete: document.querySelector('#complete'),
  fail: document.querySelector('#fail'),
  release: document.querySelector('#release'),
  invalid: document.querySelector('#invalid'),
  pause: document.querySelector('#pause'),
  resume: document.querySelector('#resume'),
  dispose: document.querySelector('#dispose'),
  reset: document.querySelector('#reset')
};

const manager = new AssetManager();
const engine = new Engine({ canvas, width: canvas.width, height: canvas.height });
engine.attachAssets(manager);

const assets = [
  { name: 'sprite', handle: manager.register('sprite', { locator: 'sprite-atlas' }) },
  { name: 'audio', handle: manager.register('audio', { locator: 'theme-track' }) },
  { name: 'config', handle: manager.register('config', { locator: 'level-settings' }) }
];

const events = [];
let completionStep = 0;
let failureStep = 0;

function describeError(error) {
  return `${error.code} at ${error.phase}/${error.field}: ${error.message}`;
}

function log(message) {
  events.unshift(message);
  if (events.length > 10) {
    events.pop();
  }
  eventsView.textContent = events.join('\n');
}

function run(label, action) {
  try {
    log(`${label}: ${action()}`);
  } catch (error) {
    log(`${label}: ${describeError(error)}`);
  }
  refresh();
}

function liveState(entry) {
  try {
    return manager.getState(entry.handle);
  } catch {
    return null;
  }
}

function firstLive(predicate) {
  return assets.find((entry) => {
    const state = liveState(entry);
    return state !== null && predicate(state);
  }) ?? null;
}

function stateLine(entry) {
  const state = liveState(entry);
  if (state === null) {
    try {
      manager.getState(entry.handle);
    } catch (error) {
      return `${entry.name}: retired (${error.code})`;
    }
    return `${entry.name}: retired`;
  }
  const result = state.result === null ? 'none' : JSON.stringify(state.result);
  const failure = state.failure === null ? 'none' : state.failure.code;
  return `${entry.name} (#${state.id}): ${state.state} result=${result} failure=${failure}`;
}

const STATE_COLORS = {
  [AssetState.PENDING]: '#9ca3af',
  [AssetState.LOADING]: '#f59e0b',
  [AssetState.LOADED]: '#34d399',
  [AssetState.FAILED]: '#f87171'
};

function draw() {
  context.fillStyle = '#0b1220';
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = '#9bd1ff';
  context.font = '16px system-ui, sans-serif';
  context.fillText(
    `engine=${engine.state} assets=${manager.state} live=${manager.assetIds.length}`,
    16,
    28
  );

  assets.forEach((entry, index) => {
    const state = liveState(entry);
    const x = 40 + index * 200;
    const y = 60;
    const color = state ? STATE_COLORS[state.state] : '#6b7280';
    const label = state ? state.state : 'RETIRED';

    context.fillStyle = color + '33';
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.fillRect(x, y, 160, 80);
    context.strokeRect(x, y, 160, 80);

    context.fillStyle = '#e6e9f0';
    context.font = '14px system-ui, sans-serif';
    context.fillText(entry.name, x + 12, y + 28);
    context.fillStyle = color;
    context.fillText(label, x + 12, y + 52);
  });
}

function refresh() {
  const diagnostic = manager.diagnostics;
  statesView.textContent = assets.map(stateLine).join('\n');
  diagnosticsView.textContent = JSON.stringify(diagnostic, null, 2);
  statusView.textContent =
    `engine=${engine.state} assets=${manager.state} ` +
    `live=${diagnostic.assetCount} ids=[${diagnostic.assetIds.join(', ')}]`;

  const disposed = manager.state === AssetManagerState.DISPOSED;
  buttons.request.disabled = disposed;
  buttons.complete.disabled = disposed;
  buttons.fail.disabled = disposed;
  buttons.release.disabled = disposed || manager.assetIds.length === 0;
  buttons.invalid.disabled = disposed;
  buttons.pause.disabled =
    disposed || engine.state !== LifecycleState.RUNNING;
  buttons.resume.disabled =
    disposed || engine.state !== LifecycleState.PAUSED;
  buttons.dispose.disabled = engine.state === LifecycleState.DISPOSED;
  draw();
}

buttons.request.addEventListener('click', () =>
  run('request loads', () => {
    let requested = 0;
    for (const entry of assets) {
      const state = liveState(entry);
      if (state !== null && state.state === AssetState.PENDING) {
        manager.requestLoad(entry.handle);
        requested += 1;
      }
    }
    return `${requested} pending asset(s) now observable as ${AssetState.LOADING}`;
  })
);

buttons.complete.addEventListener('click', () =>
  run('complete load', () => {
    const entry = firstLive((state) => state.state === AssetState.LOADING);
    if (entry === null) {
      return 'no loading asset';
    }
    completionStep += 1;
    const result = { completion: completionStep, payload: { width: 32 + completionStep } };
    manager.complete(entry.handle, result);
    const observed = manager.getState(entry.handle);
    return `#${observed.id} is ${observed.state} with opaque result ${JSON.stringify(observed.result)}`;
  })
);

buttons.fail.addEventListener('click', () =>
  run('fail load', () => {
    const entry = firstLive((state) => state.state === AssetState.LOADING);
    if (entry === null) {
      return 'no loading asset';
    }
    failureStep += 1;
    manager.fail(entry.handle, {
      code: 'INJECTED_FAILURE',
      message: `Injected failure ${failureStep}`,
      field: 'source'
    });
    const observed = manager.getState(entry.handle);
    return `#${observed.id} is ${observed.state} with ${observed.failure.code}`;
  })
);

buttons.release.addEventListener('click', () =>
  run('release asset', () => {
    const entry = assets.find((candidate) => manager.hasAsset(candidate.handle));
    if (entry === undefined) {
      return 'no live asset';
    }
    manager.release(entry.handle);
    let retiredCode = 'unknown';
    try {
      manager.getState(entry.handle);
    } catch (error) {
      retiredCode = error.code;
    }
    return `#${entry.handle.id} retired with ${retiredCode}`;
  })
);

buttons.invalid.addEventListener('click', () => {
  try {
    manager.register(' sprite ', { locator: 'duplicate' });
    log('duplicate name: unexpected acceptance');
  } catch (error) {
    const expected = error.code === ASSET_ERROR_CODES.DUPLICATE_ASSET;
    log(`${expected ? 'duplicate name' : 'unexpected error'}: ${describeError(error)}`);
  }
  refresh();
});

buttons.pause.addEventListener('click', () =>
  run('pause engine', () => {
    engine.pause();
    return `assets=${manager.state}, values unchanged`;
  })
);

buttons.resume.addEventListener('click', () =>
  run('resume engine', () => {
    engine.resume();
    return `assets=${manager.state}, values unchanged`;
  })
);

buttons.dispose.addEventListener('click', () =>
  run('dispose engine', () => {
    engine.dispose();
    return `assets=${manager.state}, diagnostics still readable`;
  })
);

buttons.reset.addEventListener('click', () => window.location.reload());

engine.setUpdateHook(() => {});
engine.setRenderHook(() => draw());

await engine.initialize();
engine.start();
log('ready: three opaque assets registered without loading anything');
refresh();
