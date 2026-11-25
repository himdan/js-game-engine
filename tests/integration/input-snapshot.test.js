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
      actions: { left: ['KeyA', 'ArrowLeft'], confirm: ['Space'] },
      keyboardOnly: []
    }
  });
  input.attach();
  return { input, source };
}

test('successive cycles present one coherent state and clear delivered edges', () => {
  const { input, source } = harness();

  input.beginCycle();
  assert.equal(input.snapshot.cycleNumber, 1);
  assert.equal(input.snapshot.actions.left.active, false);

  source.emitPress('KeyA').flush();
  input.beginCycle();
  assert.equal(input.snapshot.cycleNumber, 2);
  assert.equal(input.snapshot.actions.left.active, true);
  assert.equal(input.snapshot.actions.left.pressed, true);

  input.beginCycle();
  assert.equal(input.snapshot.actions.left.active, true);
  assert.equal(input.snapshot.actions.left.pressed, false);

  source.emitRelease('KeyA').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.left.active, false);
  assert.equal(input.snapshot.actions.left.released, true);
});

test('two controls bound to one action share a single active flag', () => {
  const { input, source } = harness();
  source.emitPress('KeyA').emitPress('ArrowLeft').flush();
  input.beginCycle();

  assert.equal(input.snapshot.actions.left.active, true);
  assert.equal(input.snapshot.actions.left.pressed, true);
  assert.equal(input.snapshot.actions.confirm.active, false);
});

test('an action with no held control stays inactive across cycles', () => {
  const { input } = harness();
  input.beginCycle();
  input.beginCycle();
  assert.deepEqual(input.snapshot.actions.confirm, {
    active: false,
    pressed: false,
    released: false
  });
  assert.equal(input.snapshot.cycleNumber, 2);
});
