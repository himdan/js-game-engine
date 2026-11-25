import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InputController } from '../../src/index.js';
import { FakeEventSource } from '../fakes/FakeEventSource.js';
import { FakeInputSurface } from '../fakes/FakeInputSurface.js';

const BINDINGS = {
  actions: { left: ['KeyA'], right: ['KeyD'], jump: ['Space'] },
  keyboardOnly: []
};

function controller() {
  const source = new FakeEventSource();
  const input = new InputController({
    source,
    surface: new FakeInputSurface(),
    bindings: BINDINGS
  });
  input.attach();
  return { input, source };
}

test('snapshot is deeply frozen with exactly the documented fields', () => {
  const { input } = controller();
  const snapshot = input.snapshot;

  assert.deepEqual(Object.keys(snapshot), [
    'state',
    'cycleNumber',
    'actions',
    'pointer',
    'touches'
  ]);
  assert.ok(Object.isFrozen(snapshot));
  assert.ok(Object.isFrozen(snapshot.actions));
  assert.ok(Object.isFrozen(snapshot.pointer));
  assert.ok(Object.isFrozen(snapshot.touches));
  assert.throws(() => {
    snapshot.cycleNumber = 99;
  }, TypeError);
  assert.throws(() => {
    snapshot.actions.left.active = true;
  }, TypeError);
});

test('two simultaneously held actions appear in one coherent snapshot', () => {
  const { input, source } = controller();
  source.emitPress('KeyA').emitPress('KeyD').flush();
  input.beginCycle();

  const snapshot = input.snapshot;
  assert.equal(snapshot.actions.left.active, true);
  assert.equal(snapshot.actions.right.active, true);
  assert.equal(snapshot.actions.jump.active, false);
  assert.equal(snapshot.cycleNumber, 1);
});

test('a published snapshot cannot change when events arrive mid-cycle', () => {
  const { input, source } = controller();
  input.beginCycle();
  const earlier = input.snapshot;

  source.emitPress('KeyA').flush();
  assert.equal(earlier.actions.left.active, false);
  assert.equal(input.snapshot.actions.left.active, false);

  input.beginCycle();
  assert.equal(input.snapshot.actions.left.active, true);
});

test('inactive actions report explicit false flags', () => {
  const { input } = controller();
  input.beginCycle();
  assert.deepEqual(input.snapshot.actions.jump, {
    active: false,
    pressed: false,
    released: false
  });
});

test('diagnostics expose active bindings, bound controls and snapshot fields', () => {
  const { input } = controller();
  const codes = input.diagnostics.map((entry) => entry.code);
  const fields = input.diagnostics.map((entry) => entry.field);

  assert.ok(codes.includes('BINDING'));
  assert.ok(codes.includes('CONTROL'));
  assert.ok(codes.includes('SNAPSHOT_FIELDS'));
  assert.ok(fields.includes('left'));
  assert.ok(fields.includes('KeyA'));
  assert.ok(fields.includes('snapshot'));
});
