import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InputController, InputError } from '../../src/index.js';
import { KeyboardSource } from '../../src/input/KeyboardSource.js';
import { FakeEventSource } from '../fakes/FakeEventSource.js';
import { FakeInputSurface } from '../fakes/FakeInputSurface.js';

function harness() {
  const source = new FakeEventSource();
  const input = new InputController({
    source,
    surface: new FakeInputSurface(),
    bindings: {
      actions: { left: ['KeyA', 'ArrowLeft'], right: ['KeyD'] },
      keyboardOnly: []
    }
  });
  input.attach();
  return { input, source };
}

test('keys are tracked by physical code, not character value', () => {
  const source = new KeyboardSource();
  source.handle({ kind: 'press', control: 'KeyA' });
  assert.equal(source.isHeld('KeyA'), true);
  source.handle({ kind: 'release', control: 'KeyA' });
  assert.equal(source.isHeld('KeyA'), false);

  assert.throws(
    () =>
      new InputController({
        source: new FakeEventSource(),
        surface: new FakeInputSurface(),
        bindings: { actions: { move: ['a'] }, keyboardOnly: [] }
      }),
    (error) => error instanceof InputError && error.code === 'UNSUPPORTED_CONTROL'
  );
});

test('the same physical key activates its action regardless of layout', () => {
  const { input, source } = harness();
  source.emitPress('KeyA').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.left.active, true);

  source.emitRelease('KeyA').emitPress('ArrowLeft').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.left.active, true);
});

test('several held keys release independently', () => {
  const { input, source } = harness();
  source.emitPress('KeyA').emitPress('KeyD').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.left.active, true);
  assert.equal(input.snapshot.actions.right.active, true);

  source.emitRelease('KeyA').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.left.active, false);
  assert.equal(input.snapshot.actions.left.released, true);
  assert.equal(input.snapshot.actions.right.active, true);
  assert.equal(input.snapshot.actions.right.released, false);
});
