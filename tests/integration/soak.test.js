import assert from 'node:assert/strict';
import { test } from 'node:test';
import { performance } from 'node:perf_hooks';
import { Engine } from '../../src/index.js';
import { RuntimeDiagnostics } from '../../src/diagnostics/RuntimeDiagnostics.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';

const CYCLES = 10_000;
const INTERVAL_MS = 1000 / 60;

function createHarness() {
  const surface = new FakeRenderingSurface();
  const scheduler = new FakeFrameScheduler();
  const documentObject = new FakeDocument({ elements: new Map([['#game', surface]]) });
  const renderer = new FakeRenderer();
  const engine = new Engine(
    { canvas: '#game', targetFPS: 60 },
    {
      document: documentObject,
      clock: new FakeClock(0),
      scheduler,
      renderer,
      logger: { debug() {} }
    }
  );
  return { engine, scheduler };
}

test('10,000-cycle soak run preserves delta cap, pacing and allocation behavior', async () => {
  const { engine, scheduler } = createHarness();
  await engine.initialize();

  const records = [];
  engine.setUpdateHook((record) => records.push(record));
  engine.start();

  let timestamp = 0;
  for (let cycle = 0; cycle < CYCLES; cycle += 1) {
    timestamp += INTERVAL_MS;
    scheduler.flush(timestamp);
    assert.equal(engine.info.frameNumber, cycle + 1);
  }

  const deltas = records.map((record) => record.deltaTime).sort((a, b) => a - b);
  const p95 = deltas[Math.floor(0.95 * deltas.length)] * 1000;
  assert.ok(
    Math.abs(p95 - INTERVAL_MS) <= 2,
    `p95 delta ${p95}ms must be within 2ms of ${INTERVAL_MS}ms`
  );

  assert.equal(records.length, CYCLES);
  assert.ok(
    records.every((record) => record === records[0]),
    'steady state must reuse one timing record'
  );

  scheduler.flush(timestamp + 60_000);
  assert.equal(engine.info.deltaTime, 0.25);
  assert.equal(engine.info.frameNumber, CYCLES + 1);
});

test('diagnostic collection stays below one percent of the 60 FPS frame budget', () => {
  const record = {
    frameNumber: 0,
    deltaTime: 0.016,
    elapsedRuntime: 0,
    fps: 60
  };
  const time = {
    getSnapshot() {
      record.frameNumber += 1;
      return record;
    }
  };
  const config = Object.freeze({ targetFPS: 60, width: 1280, height: 720 });
  const diagnostics = new RuntimeDiagnostics(time, config);

  const reads = 100_000;
  const start = performance.now();
  for (let index = 0; index < reads; index += 1) {
    diagnostics.snapshot('RUNNING');
  }
  const perReadMs = (performance.now() - start) / reads;

  assert.ok(
    perReadMs < INTERVAL_MS * 0.01,
    `diagnostic read ${perReadMs}ms must be under 1% of ${INTERVAL_MS}ms`
  );
});
