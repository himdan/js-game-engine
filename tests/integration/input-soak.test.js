import assert from 'node:assert/strict';
import { test } from 'node:test';
import { performance } from 'node:perf_hooks';
import { InputController } from '../../src/index.js';
import { FakeEventSource } from '../fakes/FakeEventSource.js';
import { FakeInputSurface } from '../fakes/FakeInputSurface.js';

const CYCLES = 10000;
const ACTIONS = 50;
const BUDGET_MS = 0.167;

function controls() {
  const identities = [];
  for (let index = 0; index < 26; index += 1) {
    identities.push(`Key${String.fromCharCode(65 + index)}`);
  }
  for (let index = 0; index < 10; index += 1) {
    identities.push(`Digit${index}`);
  }
  identities.push('ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight');
  for (let index = 1; index <= 10; index += 1) {
    identities.push(`F${index}`);
  }
  return identities;
}

test('10,000 cycles keep edges once-only, allocations bounded and time under budget', () => {
  const identities = controls();
  assert.equal(identities.length, ACTIONS);
  const names = identities.map((_, index) => `action-${index}`);
  const actions = {};
  for (let index = 0; index < ACTIONS; index += 1) {
    actions[names[index]] = [identities[index]];
  }

  const source = new FakeEventSource();
  const input = new InputController({
    source,
    surface: new FakeInputSurface(),
    bindings: { actions, keyboardOnly: [] }
  });
  input.attach();

  const warmup = 500;
  for (let cycle = 0; cycle < warmup; cycle += 1) {
    const control = identities[cycle % ACTIONS];
    source.emitPress(control).emitRelease(control).flush();
    input.beginCycle();
  }

  const startHeap = process.memoryUsage().heapUsed;
  let processingMs = 0;
  let chunkStart = performance.now();
  const samples = [];

  for (let cycle = 0; cycle < CYCLES; cycle += 1) {
    const slot = cycle % ACTIONS;
    source.emitPress(identities[slot]).emitRelease(identities[slot]).flush();
    const snapshot = input.beginCycle();
    if (cycle % 500 === 499) {
      processingMs += performance.now() - chunkStart;
      chunkStart = performance.now();
    }

    if (cycle % 500 === 0) {
      const name = names[slot];
      samples.push({
        cycle,
        name,
        pressed: snapshot.actions[name].pressed,
        released: snapshot.actions[name].released,
        active: snapshot.actions[name].active,
        actionCount: Object.keys(snapshot.actions).length
      });
      input.beginCycle();
      samples[samples.length - 1].stalePressed = input.snapshot.actions[name].pressed;
    }
  }

  const mean = processingMs / CYCLES;
  const heapGrowth = process.memoryUsage().heapUsed - startHeap;

  for (const sample of samples) {
    assert.equal(sample.pressed, true, `press edge at cycle ${sample.cycle}`);
    assert.equal(sample.released, true, `release edge at cycle ${sample.cycle}`);
    assert.equal(sample.active, false, `held state at cycle ${sample.cycle}`);
    assert.equal(sample.actionCount, ACTIONS);
    assert.equal(sample.stalePressed, false, `stale edge at cycle ${sample.cycle}`);
  }
  assert.equal(samples.length, 20);
  assert.ok(mean < BUDGET_MS, `mean ${mean.toFixed(4)} ms exceeds ${BUDGET_MS} ms`);
  assert.ok(heapGrowth < 5 * 1024 * 1024, `heap grew ${heapGrowth} bytes`);
  assert.equal(source.listenerCount, 1);
});
