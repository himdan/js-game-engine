import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InputController, InputError } from '../../src/index.js';
import { normalizeBindingData } from '../../src/input/BindingSet.js';
import { FakeEventSource } from '../fakes/FakeEventSource.js';
import { FakeInputSurface } from '../fakes/FakeInputSurface.js';

function controller(bindings) {
  return new InputController({
    source: new FakeEventSource(),
    surface: new FakeInputSurface(),
    bindings
  });
}

const VALID = {
  actions: { move: ['KeyA', 'ArrowLeft'], confirm: ['Space', 'button:0'] },
  keyboardOnly: ['confirm']
};

test('no bindings means no actions and no game-specific defaults', () => {
  const input = controller();
  input.beginCycle();
  assert.deepEqual(input.snapshot.actions, {});
  assert.deepEqual(input.exportBindings(), { actions: {}, keyboardOnly: [] });
});

test('normalization collapses duplicate controls within one action', () => {
  const result = normalizeBindingData({
    actions: { move: ['KeyA', 'KeyA', 'ArrowLeft'] },
    keyboardOnly: []
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.actions.move, ['KeyA', 'ArrowLeft']);
});

test('unknown top-level fields are rejected with the offending field', () => {
  assert.throws(
    () => controller({ ...VALID, extra: true }),
    (error) =>
      error instanceof InputError &&
      error.code === 'INVALID_BINDING' &&
      error.field === 'extra'
  );
});

test('malformed action names and empty control lists are rejected', () => {
  const badName = normalizeBindingData({ actions: { ' ': ['KeyA'] }, keyboardOnly: [] });
  assert.equal(badName.ok, false);
  assert.equal(badName.diagnostics[0].code, 'INVALID_BINDING');

  const empty = normalizeBindingData({ actions: { move: [] }, keyboardOnly: [] });
  assert.equal(empty.ok, false);
  assert.equal(empty.diagnostics[0].code, 'INVALID_BINDING');
  assert.equal(empty.diagnostics[0].field, 'move');
});

test('unsupported controls are rejected with the control identity', () => {
  const result = normalizeBindingData({ actions: { move: ['a'] }, keyboardOnly: [] });
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics[0].code, 'UNSUPPORTED_CONTROL');
  assert.equal(result.diagnostics[0].field, 'a');
});

test('one control bound to two actions names both actions', () => {
  const result = normalizeBindingData({
    actions: { left: ['KeyA'], right: ['KeyA'] },
    keyboardOnly: []
  });
  assert.equal(result.ok, false);
  const conflict = result.diagnostics.find((d) => d.code === 'CONFLICTING_BINDING');
  assert.ok(conflict);
  assert.equal(conflict.field, 'KeyA');
  assert.match(conflict.message, /left/);
  assert.match(conflict.message, /right/);
});

test('keyboard-only action without a keyboard control names the action', () => {
  const result = normalizeBindingData({
    actions: { confirm: ['button:0'] },
    keyboardOnly: ['confirm']
  });
  assert.equal(result.ok, false);
  const missing = result.diagnostics.find((d) => d.code === 'MISSING_KEYBOARD_CONTROL');
  assert.ok(missing);
  assert.equal(missing.field, 'confirm');
});

test('every invalid entry is reported in one validation pass', () => {
  const result = normalizeBindingData({
    actions: { move: ['a', 'b'] },
    keyboardOnly: []
  });
  assert.equal(result.diagnostics.filter((d) => d.code === 'UNSUPPORTED_CONTROL').length, 2);
});

test('export produces a fresh plain-data copy', () => {
  const input = controller(VALID);
  const exported = input.exportBindings();
  assert.deepEqual(exported, VALID);
  exported.actions.move.push('KeyZ');
  assert.deepEqual(input.exportBindings(), VALID);
});

test('setBindings validates then applies new actions', () => {
  const input = controller();
  input.setBindings(VALID);
  input.beginCycle();
  assert.deepEqual(Object.keys(input.snapshot.actions).sort(), ['confirm', 'move']);
  assert.throws(() => input.setBindings({ actions: { x: ['nope'] }, keyboardOnly: [] }), InputError);
  assert.deepEqual(Object.keys(input.snapshot.actions).sort(), ['confirm', 'move']);
});

test('import round trip reproduces the same actions and controls', () => {
  const original = controller({
    actions: { move: ['KeyA', 'ArrowLeft'], confirm: ['Space', 'button:0'] },
    keyboardOnly: ['confirm']
  });
  const restored = controller();
  restored.importBindings(original.exportBindings());
  assert.deepEqual(restored.exportBindings(), original.exportBindings());
});

test('failed import leaves the previous binding set unchanged', () => {
  const input = controller(VALID);
  const before = input.exportBindings();
  assert.throws(
    () =>
      input.importBindings({
        actions: { move: ['KeyQ'], confirm: ['bad-control'] },
        keyboardOnly: []
      }),
    (error) => error instanceof InputError && error.code === 'UNSUPPORTED_CONTROL'
  );
  assert.deepEqual(input.exportBindings(), before);
});

test('validation diagnostics carry code, message and field', () => {
  const input = controller(VALID);
  assert.throws(
    () => input.setBindings({ actions: { move: ['bogus'] }, keyboardOnly: [] }),
    (error) => {
      assert.equal(error.code, 'UNSUPPORTED_CONTROL');
      assert.ok(error.message.length > 0);
      assert.equal(error.field, 'bogus');
      return true;
    }
  );
  const validation = input.diagnostics.filter((entry) => entry.code === 'UNSUPPORTED_CONTROL');
  assert.equal(validation.length, 1);
  assert.ok(validation[0].message.length > 0);
  assert.equal(validation[0].field, 'bogus');
});
