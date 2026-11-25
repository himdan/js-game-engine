import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InputController } from '../../src/index.js';
import { FakeEventSource } from '../fakes/FakeEventSource.js';
import { FakeInputSurface } from '../fakes/FakeInputSurface.js';

function harness(bindings) {
  const source = new FakeEventSource();
  const input = new InputController({
    source,
    surface: new FakeInputSurface(),
    bindings
  });
  input.attach();
  return { input, source };
}

test('remapping takes effect within one cycle without a phantom action', () => {
  const { input, source } = harness({
    actions: { move: ['KeyA'] },
    keyboardOnly: []
  });

  source.emitPress('KeyA').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.move.active, true);

  input.setBindings({ actions: { move: ['KeyD'] }, keyboardOnly: [] });
  input.beginCycle();
  assert.equal(input.snapshot.actions.move.active, false);
  assert.equal(input.snapshot.actions.move.pressed, false);

  source.emitPress('KeyD').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.move.active, true);
  assert.equal(input.snapshot.actions.move.pressed, true);
});

test('changing bindings does not require changes to game logic', () => {
  const { input, source } = harness({
    actions: { confirm: ['Space'] },
    keyboardOnly: []
  });

  source.emitPress('Space').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.confirm.pressed, true);

  input.importBindings({ actions: { confirm: ['KeyEnter'] }, keyboardOnly: [] });
  source.emitRelease('Space').emitPress('KeyEnter').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.confirm.active, true);
  assert.equal(input.snapshot.actions.confirm.pressed, true);
});

test('a failed remap leaves current control behavior intact', () => {
  const { input, source } = harness({
    actions: { move: ['KeyA'] },
    keyboardOnly: []
  });
  source.emitPress('KeyA').flush();
  input.beginCycle();

  assert.throws(() =>
    input.setBindings({ actions: { move: ['button:0'], other: ['button:0'] }, keyboardOnly: [] })
  );
  input.beginCycle();
  assert.equal(input.snapshot.actions.move.active, true);
  assert.deepEqual(Object.keys(input.snapshot.actions), ['move']);
});
