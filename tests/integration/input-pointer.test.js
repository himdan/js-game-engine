import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InputController } from '../../src/index.js';
import { FakeEventSource } from '../fakes/FakeEventSource.js';
import { FakeInputSurface } from '../fakes/FakeInputSurface.js';

function harness() {
  const surface = new FakeInputSurface({ logicalWidth: 400, logicalHeight: 300 });
  const source = new FakeEventSource();
  const input = new InputController({
    source,
    surface,
    bindings: {
      actions: { primary: ['button:0'], secondary: ['button:2'] },
      keyboardOnly: []
    }
  });
  input.attach();
  return { input, source };
}

test('leaving the surface marks outside and emits a release edge for held buttons', () => {
  const { input, source } = harness();
  source.emitMove({ x: 200, y: 150 }).emitPress('button:0').flush();
  input.beginCycle();
  assert.equal(input.snapshot.pointer.inside, true);
  assert.equal(input.snapshot.actions.primary.active, true);

  source.emitInterruption('pointer-exit', { position: { x: 900, y: 150 } }).flush();
  input.beginCycle();
  assert.equal(input.snapshot.pointer.inside, false);
  assert.equal(input.snapshot.actions.primary.active, false);
  assert.equal(input.snapshot.actions.primary.released, true);
  assert.equal(input.snapshot.actions.secondary.released, false);
});

test('pointer exit after a press in the same cycle still releases', () => {
  const { input, source } = harness();
  source.emitPress('button:2').emitInterruption('pointer-exit').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.secondary.active, false);
  assert.equal(input.snapshot.actions.secondary.released, true);
  assert.equal(input.snapshot.actions.secondary.pressed, true);
});

test('movement-only snapshots report position changes with no edges', () => {
  const { input, source } = harness();
  source.emitMove({ x: 100, y: 75 }).flush();
  input.beginCycle();
  assert.equal(input.snapshot.pointer.x, 100);
  assert.equal(input.snapshot.pointer.y, 75);
  assert.equal(input.snapshot.actions.primary.pressed, false);

  source.emitMove({ x: 300, y: 225 }).flush();
  input.beginCycle();
  assert.equal(input.snapshot.pointer.x, 300);
  assert.equal(input.snapshot.pointer.y, 225);
  assert.equal(input.snapshot.actions.primary.released, false);
});
