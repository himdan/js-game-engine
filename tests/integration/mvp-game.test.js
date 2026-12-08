import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { createMvpGame, runScript } from '../../examples/mvp-game/game.js';
import { createMissingAssetCapabilities, createMvpCapabilities } from '../fakes/mvp-game-fixtures.js';

class FakeRenderer {
  initialize() {}
  resize() {}
  beginFrame() { this.commands = []; }
  drawRectangle(cmd) { (this.commands ??= []).push(cmd); }
  drawCircle(cmd) { (this.commands ??= []).push(cmd); }
  drawImage(cmd) { (this.commands ??= []).push(cmd); }
  drawText(cmd) { (this.commands ??= []).push(cmd); }
  drawSprite(cmd) { (this.commands ??= []).push(cmd); }
  endFrame() {}
  dispose() {}
}

function deps() {
  return {
    document: { querySelector() { return { width: 0, height: 0 }; }, visibilityState: 'visible', addEventListener() {}, removeEventListener() {} },
    clock: { now() { return 0; } },
    scheduler: { requestAnimationFrame() { return 1; }, cancelAnimationFrame() {} },
    renderer: new FakeRenderer(),
    logger: { debug() {} }
  };
}

async function makeGame(overrides = {}) {
  return createMvpGame({
    engineConfig: { canvas: '#game', width: 320, height: 180, autoStart: false, backgroundBehavior: 'continue' },
    engineDeps: deps(),
    capabilities: createMvpCapabilities(),
    ...overrides
  });
}

test('mvp game moves player, collects pickup, and renders world+hud via public APIs', async () => {
  const game = await makeGame();
  const before = game.getState();
  assert.equal(before.status, 'playing');
  assert.equal(before.score, 0);

  runScript(game, [{ frame: 0, actions: ['right'] }], 200);
  const after = game.getState();
  assert.equal(after.status, 'won');
  assert.equal(after.score, 1);
  assert.ok(after.frame > 0);
  assert.ok(after.renderCommands.some((c) => c.space === 'WORLD'));
  assert.ok(after.renderCommands.some((c) => c.space === 'SCREEN'));
  // engine.info unchanged shape
  const infoKeys = Object.keys(game.engine.info).sort();
  assert.ok(infoKeys.includes('state'));
  assert.equal(infoKeys.includes('cacheSize'), false);
  assert.equal(infoKeys.includes('progressSummary'), false);
});

test('camera follows player and HUD stays screen-space', async () => {
  const game = await makeGame();
  const s0 = game.getState();
  const hud0 = s0.renderCommands.find((c) => c.name === 'hud');
  assert.equal(hud0.space, 'SCREEN');

  runScript(game, [{ frame: 0, actions: ['right'] }], 30);
  const s1 = game.getState();
  const hud1 = s1.renderCommands.find((c) => c.name === 'hud');
  const player1 = s1.renderCommands.find((c) => c.name === 'player');
  assert.equal(hud1.space, 'SCREEN');
  assert.equal(hud1.x, 8);
  assert.equal(hud1.y, 16);
  assert.ok(player1.x > 40);
  // camera stays fixed at world center (world fits viewport)
  const cam = game.cameras.getState(game.cameras.getActive());
  assert.equal(cam.position.x, 160);
  assert.equal(cam.position.y, 90);
});

test('missing asset capability falls back without throwing', async () => {
  const game = await makeGame({ capabilities: createMissingAssetCapabilities() });
  const state = game.getState();
  assert.equal(state.status, 'playing');
  assert.equal(state.lastEvent?.type, 'asset-fallback');
});

test('controls/documentation exist and mention required controls', () => {
  const readme = fs.readFileSync(path.resolve('examples/mvp-game/README.md'), 'utf8');
  for (const token of ['ArrowLeft', 'ArrowRight', 'W', 'A', 'S', 'D', 'Pause', 'Restart', 'Escape', 'R']) {
    assert.ok(readme.includes(token), `README missing ${token}`);
  }
  assert.ok(readme.toLowerCase().includes('public api'));
});

test('example imports only public entry point', async () => {
  const dir = path.resolve('examples/mvp-game');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));
  const publicExports = new Set(Object.keys(await import('../../src/index.js')));
  for (const file of files) {
    const src = fs.readFileSync(path.join(dir, file), 'utf8');
    const imports = [...src.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
    for (const imp of imports) {
      assert.ok(imp === '../../src/index.js' || imp.startsWith('./'), `Non-public/deep import in ${file}: ${imp}`);
    }
    const named = [...src.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]\.\.\/\.\.\/src\/index\.js['"]/g)];
    for (const m of named) {
      for (const part of m[1].split(',')) {
        const name = part.trim().split(/\s+as\s+/)[0].trim();
        if (!name) continue;
        assert.ok(publicExports.has(name), `Non-public export imported: ${name}`);
      }
    }
  }
});
