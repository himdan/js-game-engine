import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { createMvpGame, runScript, serializeRun } from '../../examples/mvp-game/game.js';
import { createMvpCapabilities } from '../fakes/mvp-game-fixtures.js';

class FakeRenderer {
  initialize() {}
  resize() {}
  beginFrame() {}
  drawRectangle() {}
  drawCircle() {}
  drawImage() {}
  drawText() {}
  drawSprite() {}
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

async function makeGame() {
  return createMvpGame({
    engineConfig: { canvas: '#game', width: 320, height: 180, autoStart: false, backgroundBehavior: 'continue' },
    engineDeps: deps(),
    capabilities: createMvpCapabilities()
  });
}

test('two identical scripted runs produce identical serialized output', async () => {
  const script = [
    { frame: 0, actions: ['right'] },
    { frame: 10, actions: ['right', 'down'] },
    { frame: 30, actions: ['right'] },
    { frame: 60, actions: ['up'] }
  ];
  const a = await makeGame();
  const b = await makeGame();
  const outA = serializeRun(runScript(a, script, 120));
  const outB = serializeRun(runScript(b, script, 120));
  assert.equal(outA, outB);
  const parsed = JSON.parse(outA);
  assert.equal(typeof parsed.frame, 'number');
  assert.equal(typeof parsed.score, 'number');
});

test('pause and restart behave deterministically', async () => {
  const game = await makeGame();
  runScript(game, [{ frame: 0, actions: ['right'] }], 5);
  const beforePause = game.getState();
  game.step(['pause'], 1 / 60);
  const paused = game.getState();
  assert.equal(paused.status, 'paused');
  game.step(['right'], 1 / 60);
  const pausedStill = game.getState();
  assert.equal(pausedStill.status, 'paused');
  // position unchanged while paused
  const p1 = paused.renderCommands.find((c) => c.name === 'player');
  const p2 = pausedStill.renderCommands.find((c) => c.name === 'player');
  assert.equal(p1.x, p2.x);
  game.step(['pause'], 1 / 60); // resume
  game.step(['restart'], 1 / 60);
  const restarted = game.getState();
  assert.equal(restarted.status, 'playing');
  assert.equal(restarted.score, 0);
  assert.equal(restarted.remaining, 1);
});

test('missing required subsystem/config fails fast with documented message', async () => {
  await assert.rejects(() => createMvpGame({ engineConfig: null, engineDeps: deps(), capabilities: createMvpCapabilities() }), /engineConfig/);
});

test('example has no runtime dependency manifest additions', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
  assert.deepEqual(pkg.dependencies ?? {}, {});
});
