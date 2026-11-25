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
    bindings: { actions: { move: ['KeyW'] }, keyboardOnly: [] }
  });
  input.attach();
  return { input, source };
}

for (const reason of ['blur', 'visibility']) {
  test(`${reason} clears held state with no stale edges`, () => {
    const { input, source } = harness();
    source.emitPress('KeyW').flush();
    input.beginCycle();
    assert.equal(input.snapshot.actions.move.active, true);

    source.emitInterruption(reason).flush();
    input.beginCycle();
    assert.deepEqual(input.snapshot.actions.move, {
      active: false,
      pressed: false,
      released: false
    });
  });

  test(`a press followed by ${reason} in one cycle produces no edge`, () => {
    const { input, source } = harness();
    source.emitPress('KeyW').emitInterruption(reason).flush();
    input.beginCycle();
    assert.deepEqual(input.snapshot.actions.move, {
      active: false,
      pressed: false,
      released: false
    });
  });
}

test('a fresh press after focus loss produces a new edge', () => {
  const { input, source } = harness();
  source.emitPress('KeyW').emitInterruption('blur').flush();
  input.beginCycle();

  source.emitPress('KeyW').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.move.active, true);
  assert.equal(input.snapshot.actions.move.pressed, true);
});
