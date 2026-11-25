import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InputController } from '../../src/index.js';
import { FakeEventSource } from '../fakes/FakeEventSource.js';
import { FakeInputSurface } from '../fakes/FakeInputSurface.js';

function harness() {
  const source = new FakeEventSource();
  const input = new InputController({
    source,
    surface: new FakeInputSurface({ logicalWidth: 400, logicalHeight: 300 }),
    bindings: { actions: { tap: ['touch:1'] }, keyboardOnly: [] }
  });
  input.attach();
  return { input, source };
}

test('two simultaneous contacts are distinguishable with no cross-talk', () => {
  const { input, source } = harness();
  source
    .emitPress('touch:1', { position: { x: 50, y: 50 } })
    .emitPress('touch:2', { position: { x: 300, y: 200 } })
    .flush();
  input.beginCycle();

  assert.equal(input.snapshot.actions.tap.active, true);
  assert.deepEqual(input.snapshot.touches.map((contact) => contact.id).sort(), ['1', '2']);

  source.emitRelease('touch:1', { position: { x: 50, y: 50 } }).flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.tap.active, false);
  assert.equal(input.snapshot.actions.tap.released, true);
  assert.equal(input.snapshot.touches.find((contact) => contact.id === '2').active, true);
});

test('cancelling one contact does not clear the other', () => {
  const { input, source } = harness();
  source.emitPress('touch:1').emitPress('touch:2').flush();
  input.beginCycle();

  source.emitInterruption('touch-cancel', { control: 'touch:2' }).flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.tap.active, true);
  assert.equal(input.snapshot.touches.find((contact) => contact.id === '1').active, true);
  assert.equal(input.snapshot.touches.find((contact) => contact.id === '2').active, false);
});

test('touch identities follow the same held and edge rules as other controls', () => {
  const { input, source } = harness();
  source.emitPress('touch:1').emitPress('touch:1').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.tap.pressed, true);

  input.beginCycle();
  assert.equal(input.snapshot.actions.tap.pressed, false);
  assert.equal(input.snapshot.actions.tap.active, true);
});
