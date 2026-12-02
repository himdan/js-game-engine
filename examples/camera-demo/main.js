import {
  CAMERA_ERROR_CODES,
  CameraManager,
  CameraManagerState,
  Engine,
  EntityManager,
  LifecycleState,
  TransformManager
} from '../../src/index.js';

const canvas = document.querySelector('#game');
const context = canvas.getContext('2d');
const eventsView = document.querySelector('#events');
const stateView = document.querySelector('#state');
const projectionView = document.querySelector('#projection');
const diagnosticsView = document.querySelector('#diagnostics');
const statusView = document.querySelector('#status');

const buttons = {
  pan: document.querySelector('#pan'),
  rotate: document.querySelector('#rotate'),
  zoomIn: document.querySelector('#zoom-in'),
  zoomOut: document.querySelector('#zoom-out'),
  resize: document.querySelector('#resize'),
  setBounds: document.querySelector('#set-bounds'),
  oversize: document.querySelector('#oversize'),
  clearBounds: document.querySelector('#clear-bounds'),
  activateNext: document.querySelector('#activate-next'),
  invalid: document.querySelector('#invalid'),
  destroy: document.querySelector('#destroy'),
  pause: document.querySelector('#pause'),
  resume: document.querySelector('#resume'),
  dispose: document.querySelector('#dispose'),
  reset: document.querySelector('#reset')
};

const entities = new EntityManager();
const transforms = new TransformManager();
const cameras = new CameraManager();
const engine = new Engine({ canvas, width: canvas.width, height: canvas.height });
engine.attachEntities(entities);
engine.attachTransforms(transforms);
engine.attachCameras(cameras);

const worldBounds = Object.freeze({ minX: -220, minY: -140, maxX: 420, maxY: 300 });
const worldNodes = [];
const events = [];
let panStep = 0;
let rotateStep = 0;
let zoomStep = 0;
let resizeStep = 0;
let drawRows = [];
let drawBounds = null;
let drawViewport = { width: canvas.width, height: canvas.height };

function rounded(value) {
  return Math.round(value * 1000) / 1000;
}

function pointText(point) {
  return `{ x: ${rounded(point.x)}, y: ${rounded(point.y)} }`;
}

function stateText(state) {
  return JSON.stringify({
    position: { x: rounded(state.position.x), y: rounded(state.position.y) },
    rotation: rounded(state.rotation),
    zoom: rounded(state.zoom),
    viewport: state.viewport,
    bounds: state.bounds
  });
}

function describeError(label, error) {
  return `${label}: ${error.code} at ${error.phase}/${error.field}: ${error.message}`;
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
    action();
    log(`${label}: ok`);
  } catch (error) {
    log(describeError(label, error));
  }
  refresh();
}

function registerWorldNode(position, parent, rotation) {
  const entity = entities.createEntity();
  transforms.register(entity);
  if (parent !== null) {
    transforms.setParent(entity, parent);
  }
  transforms.setPosition(entity, position.x, position.y);
  transforms.setRotation(entity, rotation);
  worldNodes.push(entity);
  return entity;
}

function registerCamera(position) {
  const entity = entities.createEntity();
  transforms.register(entity);
  transforms.setPosition(entity, position.x, position.y);
  const camera = cameras.register(entity);
  cameras.setViewport(camera, canvas.width, canvas.height);
  cameras.setPosition(camera, position.x, position.y);
  return camera;
}

function setupWorld() {
  const origin = registerWorldNode({ x: 0, y: 0 }, null, 0);
  const branch = registerWorldNode({ x: 140, y: 70 }, origin, Math.PI / 6);
  registerWorldNode({ x: 70, y: 0 }, branch, Math.PI / 6);
}

function setupCameras() {
  registerCamera({ x: -60, y: -20 });
  registerCamera({ x: 120, y: 80 });
  registerCamera({ x: 260, y: -60 });
}

function activeCamera() {
  return cameras.getActive();
}

function cameraStates() {
  return cameras.cameraIds.map((id) => ({
    id,
    active: activeCamera()?.id === id,
    state: cameras.getState(id)
  }));
}

function projectionRows(active) {
  const rows = [];
  for (const node of worldNodes) {
    const world = transforms.getWorld(node);
    const screen = cameras.worldToScreen(world.position, active);
    const inverse = cameras.screenToWorld(screen, active);
    rows.push({ id: node.id, world: world.position, screen, inverse });
  }
  return rows;
}

function boundsRectangle(active, bounds) {
  const corners = [];
  for (const x of [bounds.minX, bounds.maxX]) {
    for (const y of [bounds.minY, bounds.maxY]) {
      corners.push(cameras.worldToScreen({ x, y }, active));
    }
  }
  const xs = corners.map((point) => point.x);
  const ys = corners.map((point) => point.y);
  return {
    x: Math.min(...xs),
    y: Math.min(...ys),
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys)
  };
}

function draw() {
  context.fillStyle = '#1c2230';
  context.fillRect(0, 0, canvas.width, canvas.height);

  if (drawBounds !== null) {
    context.strokeStyle = '#5b8c85';
    context.lineWidth = 2;
    context.strokeRect(drawBounds.x, drawBounds.y, drawBounds.width, drawBounds.height);
  }

  const centerX = drawViewport.width / 2;
  const centerY = drawViewport.height / 2;
  context.strokeStyle = '#9bd1ff';
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(centerX - 10, centerY);
  context.lineTo(centerX + 10, centerY);
  context.moveTo(centerX, centerY - 10);
  context.lineTo(centerX, centerY + 10);
  context.stroke();

  for (const row of drawRows) {
    context.beginPath();
    context.arc(row.screen.x, row.screen.y, 10, 0, Math.PI * 2);
    context.fillStyle = '#9bd1ff';
    context.fill();
    context.fillStyle = '#e6e9f0';
    context.font = '12px system-ui, sans-serif';
    context.fillText(row.id, row.screen.x + 13, row.screen.y + 4);
  }

  context.fillStyle = '#9bd1ff';
  context.font = '14px system-ui, sans-serif';
  context.fillText(
    `engine=${engine.state} cameras=${cameras.state} active=${activeCamera()?.id ?? 'none'}`,
    16,
    24
  );
}

function refresh() {
  // Capture diagnostics before point reads so the latest mutation or rejection stays visible.
  const diagnostic = cameras.diagnostics;
  const disposed =
    engine.state === LifecycleState.DISPOSED ||
    cameras.state === CameraManagerState.DISPOSED;
  const active = disposed ? null : activeCamera();
  const state = active === null ? null : cameras.getState(active);
  const rows = active === null ? [] : projectionRows(active);

  drawRows = rows;
  drawBounds = state?.bounds === null || state?.bounds === undefined ? null : boundsRectangle(active, state.bounds);
  drawViewport = state?.viewport ?? { width: canvas.width, height: canvas.height };

  stateView.textContent = cameraStates()
    .map((entry) => `${entry.id}${entry.active ? ' (active)' : ''}\n  ${stateText(entry.state)}`)
    .join('\n\n') || 'no live cameras';
  projectionView.textContent = rows.length
    ? rows
        .map(
          (row) =>
            `${row.id}\n  world  ${pointText(row.world)}\n  screen ${pointText(row.screen)}` +
            `\n  inverse ${pointText(row.inverse)}`
        )
        .join('\n\n')
    : 'no active camera';
  diagnosticsView.textContent = JSON.stringify(diagnostic, null, 2);
  statusView.textContent =
    `engine=${engine.state} cameras=${cameras.state} ` +
    `live=${diagnostic.cameraCount} active=${diagnostic.activeCameraId ?? 'none'} ` +
    `bounds=${state?.bounds === null || state?.bounds === undefined ? 'none' : 'set'}`;

  const hasActive = active !== null;
  buttons.pan.disabled = disposed || !hasActive;
  buttons.rotate.disabled = disposed || !hasActive;
  buttons.zoomIn.disabled = disposed || !hasActive;
  buttons.zoomOut.disabled = disposed || !hasActive;
  buttons.resize.disabled = disposed || !hasActive;
  buttons.setBounds.disabled = disposed || !hasActive || state.bounds !== null;
  buttons.oversize.disabled = disposed || !hasActive || state.bounds === null;
  buttons.clearBounds.disabled = disposed || !hasActive || state.bounds === null;
  buttons.activateNext.disabled = disposed || cameras.cameraIds.length < 2;
  buttons.invalid.disabled = disposed || !hasActive;
  buttons.destroy.disabled = disposed || !hasActive;
  buttons.pause.disabled = disposed || engine.state !== LifecycleState.RUNNING;
  buttons.resume.disabled = disposed || engine.state !== LifecycleState.PAUSED;
  buttons.dispose.disabled = disposed;
  draw();
}

buttons.pan.addEventListener('click', () =>
  run('pan', () => {
    const current = activeCamera();
    panStep += 1;
    cameras.setPosition(
      current,
      cameras.getState(current).position.x + 24,
      cameras.getState(current).position.y + 12 + (panStep % 3)
    );
  })
);

buttons.rotate.addEventListener('click', () =>
  run('rotate', () => {
    const current = activeCamera();
    rotateStep += 1;
    cameras.setRotation(current, cameras.getState(current).rotation + Math.PI / 12);
    if (rotateStep % 6 === 0) {
      cameras.setRotation(current, 0);
    }
  })
);

buttons.zoomIn.addEventListener('click', () =>
  run('zoom in', () => {
    const current = activeCamera();
    zoomStep += 1;
    cameras.setZoom(current, cameras.getState(current).zoom * 1.25);
    if (zoomStep % 4 === 0) {
      cameras.setZoom(current, 1);
    }
  })
);

buttons.zoomOut.addEventListener('click', () =>
  run('zoom out', () => {
    const current = activeCamera();
    cameras.setZoom(current, cameras.getState(current).zoom / 1.25);
  })
);

buttons.resize.addEventListener('click', () =>
  run('resize viewport', () => {
    const current = activeCamera();
    resizeStep = (resizeStep + 1) % 2;
    const viewport = resizeStep === 0
      ? { width: canvas.width, height: canvas.height }
      : { width: 480, height: 270 };
    cameras.setViewport(current, viewport.width, viewport.height);
  })
);

buttons.setBounds.addEventListener('click', () =>
  run('set bounds', () => {
    cameras.setBounds(activeCamera(), worldBounds);
  })
);

buttons.oversize.addEventListener('click', () =>
  run('oversize viewport', () => {
    cameras.setViewport(activeCamera(), 1200, 800);
  })
);

buttons.clearBounds.addEventListener('click', () =>
  run('clear bounds', () => {
    cameras.clearBounds(activeCamera());
    cameras.setViewport(activeCamera(), canvas.width, canvas.height);
  })
);

buttons.activateNext.addEventListener('click', () =>
  run('activate next', () => {
    const ids = cameras.cameraIds;
    const current = activeCamera();
    const nextIndex = (ids.indexOf(current.id) + 1) % ids.length;
    cameras.setActive(ids[nextIndex]);
  })
);

buttons.invalid.addEventListener('click', () => {
  try {
    cameras.setZoom(activeCamera(), 0);
    log('zero zoom: unexpected acceptance');
  } catch (error) {
    const expected =
      error.code === CAMERA_ERROR_CODES.INVALID_ZOOM && error.field === 'zoom';
    log(`${expected ? 'zero zoom' : 'unexpected error'}: ${error.code} at ${error.phase}/${error.field}`);
  }
  refresh();
});

buttons.destroy.addEventListener('click', () =>
  run('destroy active entity', () => {
    const current = activeCamera();
    entities.destroyEntity(current.entityId);
    const next = activeCamera();
    log(`destroy ${current.id}: active=${next?.id ?? 'none'}`);
  })
);

buttons.pause.addEventListener('click', () =>
  run('pause', () => {
    engine.pause();
  })
);

buttons.resume.addEventListener('click', () =>
  run('resume', () => {
    engine.resume();
  })
);

buttons.dispose.addEventListener('click', () =>
  run('dispose engine', () => {
    engine.dispose();
  })
);

buttons.reset.addEventListener('click', () => window.location.reload());

engine.setUpdateHook(() => {});
engine.setRenderHook(() => draw());

await engine.initialize();
engine.start();
setupWorld();
setupCameras();
log('ready: three cameras registered; the first is active');
refresh();
