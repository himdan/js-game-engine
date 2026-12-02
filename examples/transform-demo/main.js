import {
  Engine,
  EntityManager,
  LifecycleState,
  TransformManager,
  TransformManagerState,
  TRANSFORM_ERROR_CODES
} from '../../src/index.js';

const canvas = document.querySelector('#game');
const context = canvas.getContext('2d');
const eventsView = document.querySelector('#events');
const snapshotsView = document.querySelector('#snapshots');
const relationshipsView = document.querySelector('#relationships');
const diagnosticsView = document.querySelector('#diagnostics');
const statusView = document.querySelector('#status');

const buttons = {
  move: document.querySelector('#move'),
  rotate: document.querySelector('#rotate'),
  scale: document.querySelector('#scale'),
  detach: document.querySelector('#detach'),
  reattach: document.querySelector('#reattach'),
  cycle: document.querySelector('#cycle'),
  destroy: document.querySelector('#destroy'),
  pause: document.querySelector('#pause'),
  resume: document.querySelector('#resume'),
  dispose: document.querySelector('#dispose'),
  reset: document.querySelector('#reset')
};

const entities = new EntityManager();
const transforms = new TransformManager();
const engine = new Engine({ canvas, width: canvas.width, height: canvas.height });
engine.attachEntities(entities);
engine.attachTransforms(transforms);

const events = [];
const scaleChoices = [1, 1.25, 0.75, -1];
let root = null;
let child = null;
let grandchild = null;
let moveStep = 0;
let rotateStep = 0;
let scaleStep = 0;
let renderRows = [];
let renderRelationships = [];

function log(message) {
  events.unshift(message);
  if (events.length > 10) {
    events.pop();
  }
  eventsView.textContent = events.join('\n');
}

function rounded(value) {
  return Math.round(value * 1000) / 1000;
}

function oneLine(snapshot) {
  return JSON.stringify({
    position: { x: rounded(snapshot.position.x), y: rounded(snapshot.position.y) },
    rotation: rounded(snapshot.rotation),
    scale: rounded(snapshot.scale)
  });
}

function describeError(label, error) {
  return `${label}: ${error.code} at ${error.phase}/${error.field}: ${error.message}`;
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

function draw(rows = renderRows, relationships = renderRelationships) {
  context.fillStyle = '#1c2230';
  context.fillRect(0, 0, canvas.width, canvas.height);

  const byId = new Map(rows.map((row) => [row.id, row]));
  context.lineWidth = 2;
  for (const entry of relationships) {
    const parent = byId.get(entry.parentId);
    const node = byId.get(entry.entityId);
    if (parent === undefined || node === undefined) {
      continue;
    }
    context.beginPath();
    context.moveTo(parent.world.position.x, parent.world.position.y);
    context.lineTo(node.world.position.x, node.world.position.y);
    context.strokeStyle = '#5b8c85';
    context.stroke();
  }

  for (const row of rows) {
    const { x, y } = row.world.position;
    context.beginPath();
    context.arc(x, y, 14, 0, Math.PI * 2);
    context.fillStyle = row.id === root?.id ? '#9bd1ff' : '#5b8c85';
    context.fill();
    context.fillStyle = '#e6e9f0';
    context.font = '12px system-ui, sans-serif';
    context.fillText(row.id, x - 6, y + 4);
  }

  context.fillStyle = '#9bd1ff';
  context.font = '14px system-ui, sans-serif';
  context.fillText(
    `engine=${engine.state} transforms=${transforms.state} live=${rows.length}`,
    16,
    24
  );
}

function snapshotRows() {
  const rows = [];
  for (const id of transforms.transformIds) {
    rows.push({
      id,
      local: transforms.getLocal(id),
      world: transforms.getWorld(id)
    });
  }
  return rows;
}

function refresh() {
  // Capture diagnostics before world reads so a rejection remains the latest visible operation.
  const diagnostic = transforms.diagnostics;
  const disposed =
    engine.state === LifecycleState.DISPOSED ||
    transforms.state === TransformManagerState.DISPOSED;
  const rows = disposed ? [] : snapshotRows();
  renderRows = rows;
  renderRelationships = [...diagnostic.relationships];

  snapshotsView.textContent = rows.length
    ? rows.map((row) => `${row.id}\n  local  ${oneLine(row.local)}\n  world  ${oneLine(row.world)}`).join('\n')
    : 'no live transforms';
  relationshipsView.textContent = JSON.stringify(diagnostic.relationships, null, 2);
  diagnosticsView.textContent = JSON.stringify(diagnostic, null, 2);
  statusView.textContent =
    `engine=${engine.state} transforms=${transforms.state} ` +
    `live=${diagnostic.transformCount} roots=${diagnostic.rootIds.join(', ') || 'none'}`;

  const liveRoot = !disposed && root !== null && transforms.hasTransform(root);
  const liveChild = !disposed && child !== null && transforms.hasTransform(child);
  const liveGrandchild =
    !disposed && grandchild !== null && transforms.hasTransform(grandchild);
  const childParent =
    diagnostic.relationships.find((entry) => entry.entityId === child?.id)?.parentId ?? null;

  buttons.move.disabled = disposed || !liveRoot;
  buttons.rotate.disabled = disposed || !liveRoot;
  buttons.scale.disabled = disposed || !liveRoot;
  buttons.detach.disabled = disposed || !liveChild || childParent === null;
  buttons.reattach.disabled = disposed || !liveRoot || !liveChild || childParent !== null;
  buttons.cycle.disabled = disposed || !liveRoot || !liveGrandchild;
  buttons.destroy.disabled = disposed || !liveRoot;
  buttons.pause.disabled = disposed || engine.state !== LifecycleState.RUNNING;
  buttons.resume.disabled = disposed || engine.state !== LifecycleState.PAUSED;
  buttons.dispose.disabled = disposed;
  draw();
}

function setupHierarchy() {
  root = entities.createEntity();
  child = entities.createEntity();
  grandchild = entities.createEntity();

  transforms.register(root);
  transforms.register(child);
  transforms.register(grandchild);
  transforms.setParent(child, root);
  transforms.setParent(grandchild, child);

  transforms.setPosition(root, 180, 110);
  transforms.setPosition(child, 80, 0);
  transforms.setRotation(child, Math.PI / 4);
  transforms.setPosition(grandchild, 60, 0);
  transforms.setRotation(grandchild, Math.PI / 4);
}

buttons.move.addEventListener('click', () =>
  run('move root', () => {
    moveStep += 1;
    transforms.setPosition(root, 180 + ((moveStep * 29) % 220), 110 + ((moveStep * 19) % 90));
  })
);

buttons.rotate.addEventListener('click', () =>
  run('rotate root', () => {
    rotateStep += 1;
    transforms.setRotation(root, (rotateStep * Math.PI) / 12);
  })
);

buttons.scale.addEventListener('click', () =>
  run('scale root', () => {
    scaleStep = (scaleStep + 1) % scaleChoices.length;
    transforms.setScale(root, scaleChoices[scaleStep]);
  })
);

buttons.detach.addEventListener('click', () =>
  run('detach child', () => {
    transforms.clearParent(child);
  })
);

buttons.reattach.addEventListener('click', () =>
  run('reattach child', () => {
    transforms.setParent(child, root);
  })
);

buttons.cycle.addEventListener('click', () => {
  try {
    transforms.setParent(root, grandchild);
    log('cycle: unexpected acceptance');
  } catch (error) {
    const expected = error.code === TRANSFORM_ERROR_CODES.CYCLE_DETECTED;
    log(`${expected ? 'cycle' : 'unexpected error'}: ${error.code} at ${error.phase}/${error.field}`);
  }
  refresh();
});

buttons.destroy.addEventListener('click', () =>
  run('destroy root entity', () => {
    entities.destroyEntity(root);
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
setupHierarchy();
log('ready: root, child and grandchild are live in registration order');
refresh();
