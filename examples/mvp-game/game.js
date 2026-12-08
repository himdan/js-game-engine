import {
  AssetLoaderManager,
  CameraManager,
  EntityManager,
  Engine,
  LoaderKind,
  PhysicsManager,
  RenderManager,
  RenderSpace,
  RenderableType,
  Scene,
  SceneManager,
  TransformManager
} from '../../src/index.js';

const DEFAULTS = Object.freeze({
  fixedDelta: 1 / 60,
  maxStepsPerFrame: 5,
  speed: 120,
  worldBounds: Object.freeze({ minX: 16, minY: 16, maxX: 304, maxY: 164 })
});

function freezeState(state) {
  return Object.freeze({
    ...state,
    lastEvent: state.lastEvent ? Object.freeze({ ...state.lastEvent }) : null,
    renderCommands: Object.freeze((state.renderCommands ?? []).map((c) => Object.freeze({ ...c })))
  });
}

function err(msg) { return new Error(msg); }

export async function createMvpGame({ engineConfig, engineDeps = {}, capabilities = {}, config = {} } = {}) {
  if (!engineConfig || typeof engineConfig !== 'object') throw err('Missing required engineConfig.');
  const cfg = { ...DEFAULTS, ...(config ?? {}) };

  const engine = new Engine(engineConfig, engineDeps);
  const scenes = new SceneManager();
  const entities = new EntityManager();
  const transforms = new TransformManager();
  const cameras = new CameraManager();
  const assets = new AssetLoaderManager({ capabilities });
  const physics = new PhysicsManager();
  const render = new RenderManager();
  render.setCameraManager(cameras);
  render.setAssetManager(assets.assetManager);

  engine
    .attachScenes(scenes)
    .attachEntities(entities)
    .attachTransforms(transforms)
    .attachCameras(cameras)
    .attachAssets(assets.assetManager)
    .attachPhysics(physics)
    .attachRender(render);

  try {
    assets.registerAdapter(LoaderKind.IMAGE, {
      kind: LoaderKind.IMAGE,
      capabilities: ['image.decode'],
      async load({ key, source, capabilities: caps }) {
        return caps['image.decode']({ key, source });
      }
    });
  } catch {
    // adapter registration may already exist
  }

  for (const [name, present] of [
    ['scenes', !!scenes], ['entities', !!entities], ['transforms', !!transforms],
    ['cameras', !!cameras], ['physics', !!physics], ['render', !!render]
  ]) {
    if (!present) throw err(`Missing required subsystem: ${name}`);
  }

  await engine.initialize();

  const scene = new Scene('mvp');
  scenes.register(scene);
  scenes.activate('mvp');

  const player = entities.createEntity();
  entities.attachComponent(player, 'tag', { value: 'player' });
  const pickup = entities.createEntity();
  entities.attachComponent(pickup, 'tag', { value: 'pickup' });
  const wall = entities.createEntity();
  entities.attachComponent(wall, 'tag', { value: 'wall' });

  const playerT = transforms.register(player);
  transforms.setPosition(playerT, 40, 90);
  const pickupT = transforms.register(pickup);
  transforms.setPosition(pickupT, 120, 90);
  const wallT = transforms.register(wall);
  transforms.setPosition(wallT, 200, 90);

  const camera = cameras.register(player);
  cameras.setActive(camera);
  cameras.setViewport(camera, engineConfig.width ?? 320, engineConfig.height ?? 180);
  cameras.setPosition(camera, 160, 90);

  physics.register('player', player, { type: 'rectangle', width: 16, height: 16 }, { x: 40, y: 90, bodyType: 'DYNAMIC', trigger: false });
  physics.register('pickup', pickup, { type: 'rectangle', width: 12, height: 12 }, { x: 120, y: 90, bodyType: 'STATIC', trigger: true });
  physics.register('wall', wall, { type: 'rectangle', width: 16, height: 64 }, { x: 200, y: 90, bodyType: 'STATIC', trigger: false });

  const owner = { kind: 'mvp-demo' };
  render.register({ name: 'player', owner, type: RenderableType.RECTANGLE, space: RenderSpace.WORLD, x: 40, y: 90, width: 16, height: 16, fill: '#4af', stroke: null, layer: 1 });
  render.register({ name: 'pickup', owner, type: RenderableType.RECTANGLE, space: RenderSpace.WORLD, x: 120, y: 90, width: 12, height: 12, fill: '#fd4', stroke: null, layer: 1 });
  render.register({ name: 'wall', owner, type: RenderableType.RECTANGLE, space: RenderSpace.WORLD, x: 200, y: 90, width: 16, height: 64, fill: '#888', stroke: null, layer: 0 });
  render.register({ name: 'hud', owner, type: RenderableType.TEXT, space: RenderSpace.SCREEN, x: 8, y: 16, text: 'Score: 0', color: '#fff', font: '12px sans-serif', layer: 10 });

  let assetFallback = false;
  if (typeof assets.load === 'function') {
    try {
      assets.load('player-image', { url: 'player.png' }, LoaderKind.IMAGE);
      if (typeof assets.whenLoaded === 'function') {
        await assets.whenLoaded('player-image');
        const st = typeof assets.getState === 'function' ? assets.getState('player-image') : null;
        if (st?.state === 'FAILED') assetFallback = true;
      }
    } catch {
      assetFallback = true;
    }
  }

  const state = {
    status: 'playing',
    playerId: typeof player.id === 'number' ? player.id : Number(String(player.id).replace(/\D+/g, '') || 1),
    score: 0,
    remaining: 1,
    frame: 0,
    lastEvent: assetFallback ? { type: 'asset-fallback' } : null,
    renderCommands: []
  };

  function readPlayerPos() {
    const p = transforms.getLocal(playerT);
    return { x: p.position.x, y: p.position.y };
  }

  function syncFromPlayer(x, y) {
    render.update(render.getState('player'), { x, y });
    // camera fixed at world center so movement is visible on screen
    cameras.setPosition(camera, 160, 90);
    try { physics.setPose('player', x, y); } catch {}
    render.update(render.getState('hud'), { text: `Score: ${state.score}${state.status === 'paused' ? ' (paused)' : ''}${state.status === 'won' ? ' (won)' : ''}` });
    if (state.remaining <= 0) {
      try { render.update(render.getState('pickup'), { visible: false }); } catch {}
    } else {
      const pk = transforms.getLocal(pickupT);
      render.update(render.getState('pickup'), { x: pk.position.x, y: pk.position.y, visible: true });
    }
  }

  function captureRenderCommands() {
    const ids = [...render.renderableIds].sort((a, b) => a - b);
    const cmds = [];
    for (const id of ids) {
      const s = render.getState(id);
      if (!s.visible) continue;
      cmds.push({
        id: s.id,
        name: s.name ?? null,
        type: s.type,
        space: s.space,
        x: s.x,
        y: s.y,
        width: s.width ?? null,
        height: s.height ?? null,
        radius: s.radius ?? null,
        text: s.text ?? null,
        visible: s.visible
      });
    }
    state.renderCommands = cmds;
  }

  function restart() {
    state.status = 'playing';
    state.score = 0;
    state.remaining = 1;
    state.frame = 0;
    state.lastEvent = { type: 'restart' };
    transforms.setPosition(playerT, 40, 90);
    try { physics.setPose('player', 40, 90); } catch {}
    try { render.update(render.getState('pickup'), { visible: true, x: 220, y: 90 }); } catch {}
    syncFromPlayer(40, 90);
    captureRenderCommands();
    return getState();
  }

  function step(actions = [], dt = cfg.fixedDelta) {
    const set = new Set(Array.isArray(actions) ? actions : []);
    if (set.has('restart')) return restart();
    if (set.has('pause')) {
      state.status = state.status === 'paused' ? 'playing' : 'paused';
      state.lastEvent = { type: state.status === 'paused' ? 'pause' : 'resume' };
      const p = readPlayerPos();
      syncFromPlayer(p.x, p.y);
      captureRenderCommands();
      state.frame += 1;
      return getState();
    }
    if (state.status !== 'playing') {
      captureRenderCommands();
      state.frame += 1;
      return getState();
    }

    let vx = 0; let vy = 0;
    if (set.has('left')) vx -= cfg.speed;
    if (set.has('right')) vx += cfg.speed;
    if (set.has('up')) vy -= cfg.speed;
    if (set.has('down')) vy += cfg.speed;

    const p = readPlayerPos();
    let nx = p.x + vx * dt;
    let ny = p.y + vy * dt;
    nx = Math.max(cfg.worldBounds.minX, Math.min(cfg.worldBounds.maxX, nx));
    ny = Math.max(cfg.worldBounds.minY, Math.min(cfg.worldBounds.maxY, ny));

    const w = transforms.getLocal(wallT);
    const hitWall = Math.abs(nx - w.position.x) < 16 && Math.abs(ny - w.position.y) < 40;
    if (hitWall) { nx = p.x; state.lastEvent = { type: 'collision', with: 'wall' }; }

    transforms.setPosition(playerT, nx, ny);
    try { physics.setPose('player', nx, ny); } catch {}
    try { physics.step(dt); } catch {}

    if (state.remaining > 0) {
      const pk = transforms.getLocal(pickupT);
      if (Math.abs(nx - pk.position.x) < 14 && Math.abs(ny - pk.position.y) < 14) {
        state.score += 1;
        state.remaining = 0;
        state.status = 'won';
        state.lastEvent = { type: 'pickup', score: state.score };
      }
    }

    syncFromPlayer(nx, ny);
    captureRenderCommands();
    state.frame += 1;
    return getState();
  }

  function getState() {
    return freezeState({
      status: state.status,
      playerId: state.playerId,
      score: state.score,
      remaining: state.remaining,
      frame: state.frame,
      lastEvent: state.lastEvent,
      renderCommands: state.renderCommands
    });
  }

  syncFromPlayer(40, 90);
  captureRenderCommands();

  return { engine, config: cfg, scene, entities, transforms, cameras, assets, physics, render, getState, step, restart };
}

export function runScript(game, script = [], steps = 0) {
  const byFrame = new Map();
  for (const frame of script) byFrame.set(frame?.frame ?? 0, Array.isArray(frame?.actions) ? [...frame.actions] : []);
  const maxScriptFrame = byFrame.size ? Math.max(...byFrame.keys()) + 1 : 0;
  const total = Math.max(steps, maxScriptFrame, 0);
  let last = game.getState();
  let active = [];
  for (let i = 0; i < total; i += 1) {
    if (byFrame.has(i)) active = byFrame.get(i);
    last = game.step(active, game.config.fixedDelta);
  }
  return last;
}

export function serializeRun(gameState) { return JSON.stringify(gameState); }
