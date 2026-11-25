import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InputController } from '../../src/index.js';
import { FakeEventSource } from '../fakes/FakeEventSource.js';
import { FakeInputSurface } from '../fakes/FakeInputSurface.js';

function harness() {
  const source = new FakeEventSource();
  const input = new InputController({
    source,
    surface: new FakeInputSurface(),
    bindings: {
      actions: { move: ['KeyW'], confirm: ['Space'] },
      keyboardOnly: []
    }
  });
  input.attach();
  return { input, source };
}

test('edge order is preserved and no stale edge survives an idle cycle', () => {
  const { input, source } = harness();

  source.emitPress('KeyW').flush();
  input.beginCycle();
  const first = input.snapshot.actions.move;
  assert.equal(first.pressed, true);
  assert.equal(first.released, false);

  input.beginCycle();
  assert.equal(input.snapshot.actions.move.pressed, false);
  assert.equal(input.snapshot.actions.move.released, false);

  source.emitRelease('KeyW').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.move.released, true);
  assert.equal(input.snapshot.actions.move.pressed, false);
});

test('edges for different actions remain independent across cycles', () => {
  const { input, source } = harness();
  source.emitPress('KeyW').emitPress('Space').flush();
  input.beginCycle();

  assert.equal(input.snapshot.actions.move.pressed, true);
  assert.equal(input.snapshot.actions.confirm.pressed, true);

  source.emitRelease('KeyW').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.move.released, true);
  assert.equal(input.snapshot.actions.confirm.released, false);
  assert.equal(input.snapshot.actions.confirm.active, true);
});

test('one press edge survives a mid-cycle repeat without duplication', () => {
  const { input, source } = harness();
  source.emitPress('Space').flush();
  input.beginCycle();
  const delivered = input.snapshot;

  source.emitPress('Space').emitPress('Space').flush();
  assert.equal(input.snapshot.actions.confirm.pressed, true);
  input.beginCycle();
  assert.equal(input.snapshot.actions.confirm.pressed, false);
  assert.deepEqual(delivered.actions.confirm, {
    active: true,
    pressed: true,
    released: false
  });
});
