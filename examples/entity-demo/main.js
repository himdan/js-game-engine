import {
  Engine,
  EntityManager,
  EntityManagerState,
  LifecycleState
} from '../../src/index.js';

const canvas = document.querySelector('#game');
const context = canvas.getContext('2d');
const eventsView = document.querySelector('#events');
const queryView = document.querySelector('#query-result');
const diagnosticsView = document.querySelector('#diagnostics');
const statusView = document.querySelector('#status');

const buttons = {
  create: document.querySelector('#create'),
  replace: document.querySelector('#replace'),
  remove: document.querySelector('#remove'),
  destroy: document.querySelector('#destroy'),
  query: document.querySelector('#query'),
  pause: document.querySelector('#pause'),
  resume: document.querySelector('#resume'),
  dispose: document.querySelector('#dispose')
};

const manager = new EntityManager();
const engine = new Engine({ canvas, width: canvas.width, height: canvas.height });
engine.attachEntities(manager);

const events = [];
let selectedId = null;
let created = 0;

function log(message) {
  events.push(message);
  if (events.length > 12) {
    events.shift();
  }
  eventsView.textContent = events.join('\n');
}

function positionComponent(x, y) {
  return {
    x,
    y,
    release(context) {
      log(`${context.entityId}: position release (${context.reason})`);
    }
  };
}

function healthComponent(value) {
  return {
    value,
    dispose(context) {
      log(`${context.entityId}: health dispose (${context.reason})`);
    }
  };
}

function hasSelected() {
  return selectedId !== null && manager.hasEntity(selectedId);
}

function refresh() {
  const diagnostic = manager.diagnostics;
  const disposed = manager.state === EntityManagerState.DISPOSED;
  const queryResult = disposed ? [] : manager.query(['position', 'health']);
  queryView.textContent = disposed
    ? 'query unavailable after disposal'
    : `query(['position', 'health'])\n${JSON.stringify(queryResult)}`;
  diagnosticsView.textContent = JSON.stringify(diagnostic, null, 2);
  statusView.textContent =
    `engine=${engine.state} manager=${manager.state} selected=${selectedId ?? 'none'} ` +
    `entities=${diagnostic.entityCount} components=${diagnostic.componentCount}`;

  const engineDisposed = engine.state === LifecycleState.DISPOSED;
  buttons.create.disabled = engineDisposed;
  buttons.replace.disabled = engineDisposed || !hasSelected();
  buttons.remove.disabled = engineDisposed || !hasSelected();
  buttons.destroy.disabled = engineDisposed || !hasSelected();
  buttons.query.disabled = engineDisposed;
  buttons.pause.disabled = engineDisposed || engine.state !== LifecycleState.RUNNING;
  buttons.resume.disabled = engineDisposed || engine.state !== LifecycleState.PAUSED;
  buttons.dispose.disabled = engineDisposed;
}

function createEntity() {
  const entity = manager.createEntity();
  created += 1;
  const x = 48 + ((created * 72) % (canvas.width - 96));
  const y = 48 + ((created * 47) % (canvas.height - 96));
  manager.attachComponent(entity, 'position', positionComponent(x, y));
  manager.attachComponent(entity, 'health', healthComponent(100));
  selectedId = entity.id;
  log(`${entity.id}: created with position and health`);
  refresh();
}

function replacePosition() {
  if (!hasSelected()) {
    return;
  }
  const current = manager.getComponent(selectedId, 'position');
  manager.attachComponent(
    selectedId,
    'position',
    positionComponent(
      (current.x + 64) % (canvas.width - 48) + 24,
      (current.y + 37) % (canvas.height - 48) + 24
    )
  );
  log(`${selectedId}: position replaced`);
  refresh();
}

function removeHealth() {
  if (!hasSelected()) {
    return;
  }
  manager.removeComponent(selectedId, 'health');
  log(`${selectedId}: health removed`);
  refresh();
}

function destroySelected() {
  if (!hasSelected()) {
    return;
  }
  const id = selectedId;
  manager.destroyEntity(id);
  selectedId = manager.entityIds.at(-1) ?? null;
  log(`${id}: destroyed`);
  refresh();
}

function runQuery() {
  const result = manager.query(['position', 'health']);
  log(`query ['position', 'health'] -> ${JSON.stringify(result)}`);
  refresh();
}

buttons.create.addEventListener('click', createEntity);
buttons.replace.addEventListener('click', replacePosition);
buttons.remove.addEventListener('click', removeHealth);
buttons.destroy.addEventListener('click', destroySelected);
buttons.query.addEventListener('click', runQuery);
buttons.pause.addEventListener('click', () => {
  engine.pause();
  log(`engine paused; manager=${manager.state}`);
  refresh();
});
buttons.resume.addEventListener('click', () => {
  if (engine.state === LifecycleState.PAUSED) {
    engine.resume();
    log(`engine resumed; manager=${manager.state}`);
    refresh();
  }
});
buttons.dispose.addEventListener('click', () => {
  engine.dispose();
  log(`engine disposed; manager=${manager.state}`);
  refresh();
});

engine.setUpdateHook(() => {});
engine.setRenderHook(() => {
  context.fillStyle = '#1c2230';
  context.fillRect(0, 0, canvas.width, canvas.height);

  for (const id of manager.query(['position'])) {
    const position = manager.getComponent(id, 'position');
    context.beginPath();
    context.arc(position.x, position.y, 12, 0, Math.PI * 2);
    context.fillStyle = id === selectedId ? '#9bd1ff' : '#5b8c85';
    context.fill();
    context.fillStyle = '#e6e9f0';
    context.font = '12px system-ui, sans-serif';
    context.fillText(id, position.x - 6, position.y + 4);
  }

  context.fillStyle = '#9bd1ff';
  context.font = '14px system-ui, sans-serif';
  context.fillText(`manager=${manager.state} entities=${manager.entityIds.length}`, 16, 24);
  refresh();
});

await engine.initialize();
engine.start();
createEntity();
createEntity();
log('ready: entities render their position components through a query');
refresh();
