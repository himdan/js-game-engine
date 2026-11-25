import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InputController, InputError, InputState } from '../../src/index.js';
import { FakeEventSource } from '../fakes/FakeEventSource.js';
import { FakeInputSurface } from '../fakes/FakeInputSurface.js';

const BINDINGS = {
  actions: { move: ['KeyW'], click: ['button:0'] },
  keyboardOnly: []
};

function harness(options = {}) {
  const source = new FakeEventSource(options.source);
  const input = new InputController({
    source,
    surface: new FakeInputSurface(),
    bindings: BINDINGS
  });
  return { input, source };
}

test('a controller starts detached with no listeners', () => {
  const { input, source } = harness();
  assert.equal(input.state, InputState.DETACHED);
  assert.equal(source.listenerCount, 0);
});

test('attach activates and registers exactly one listener', () => {
  const { input, source } = harness();
  input.attach();
  assert.equal(input.state, InputState.ACTIVE);
  assert.equal(source.listenerCount, 1);
  assert.throws(
    () => input.attach(),
    (error) => error instanceof InputError && error.code === 'INVALID_TRANSITION'
  );
});

test('suspend removes listeners and discards held state and edges', () => {
  const { input, source } = harness();
  input.attach();
  source.emitPress('KeyW').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.move.active, true);

  input.suspend();
  assert.equal(input.state, InputState.SUSPENDED);
  assert.equal(source.listenerCount, 0);

  source.emitPress('button:0').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.move.active, false);
  assert.equal(input.snapshot.actions.click.active, false);
  assert.equal(input.snapshot.actions.click.pressed, false);
});

test('resume restores listeners with a fresh baseline', () => {
  const { input, source } = harness();
  input.attach();
  source.emitPress('KeyW').flush();
  input.beginCycle();
  input.suspend();
  input.resume();

  assert.equal(input.state, InputState.ACTIVE);
  assert.equal(source.listenerCount, 1);
  input.beginCycle();
  assert.equal(input.snapshot.actions.move.active, false);
  assert.equal(input.snapshot.actions.move.pressed, false);
});

test('invalid state transitions are rejected without changing state', () => {
  const { input } = harness();
  assert.throws(
    () => input.suspend(),
    (error) => error instanceof InputError && error.code === 'INVALID_TRANSITION'
  );
  assert.throws(
    () => input.resume(),
    (error) => error instanceof InputError && error.code === 'INVALID_TRANSITION'
  );
  assert.equal(input.state, InputState.DETACHED);

  input.attach();
  assert.throws(
    () => input.resume(),
    (error) => error instanceof InputError && error.code === 'INVALID_TRANSITION'
  );
  assert.equal(input.state, InputState.ACTIVE);
});

test('disposal is terminal and removes all listeners', () => {
  const { input, source } = harness();
  input.attach();
  input.dispose();

  assert.equal(input.state, InputState.DISPOSED);
  assert.equal(source.listenerCount, 0);

  for (const operation of [
    () => input.attach(),
    () => input.suspend(),
    () => input.resume(),
    () => input.beginCycle(),
    () => input.setBindings(BINDINGS),
    () => input.exportBindings(),
    () => input.importBindings(BINDINGS),
    () => input.dispose()
  ]) {
    assert.throws(
      operation,
      (error) => error instanceof InputError && error.code === 'INPUT_DISPOSED'
    );
  }

  source.emitPress('KeyW').flush();
  assert.equal(source.listenerCount, 0);
});

test('detached and suspended controllers can also be disposed', () => {
  const detached = harness();
  detached.input.dispose();
  assert.equal(detached.input.state, InputState.DISPOSED);

  const suspended = harness();
  suspended.input.attach();
  suspended.input.suspend();
  suspended.input.dispose();
  assert.equal(suspended.input.state, InputState.DISPOSED);
  assert.equal(suspended.source.listenerCount, 0);
});

test('attach rejects a missing platform capability and names the facility', () => {
  const { input } = harness({ source: { capabilities: ['event-source', 'pointer'] } });
  assert.throws(
    () => input.attach(),
    (error) =>
      error instanceof InputError &&
      error.code === 'CAPABILITY_UNAVAILABLE' &&
      error.field === 'keyboard' &&
      /keyboard/.test(error.message)
  );
  assert.equal(input.state, InputState.DETACHED);
});

test('attach rejects an absent event source', () => {
  const input = new InputController({ bindings: BINDINGS });
  assert.throws(
    () => input.attach(),
    (error) =>
      error instanceof InputError &&
      error.code === 'CAPABILITY_UNAVAILABLE' &&
      error.field === 'event-source'
  );
});
