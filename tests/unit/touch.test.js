import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InputController } from '../../src/index.js';
import { TouchSource } from '../../src/input/TouchSource.js';
import { FakeEventSource } from '../fakes/FakeEventSource.js';
import { FakeInputSurface } from '../fakes/FakeInputSurface.js';

const SURFACE = new FakeInputSurface({ logicalWidth: 400, logicalHeight: 300 });

function harness() {
  const source = new FakeEventSource();
  const input = new InputController({
    source,
    surface: SURFACE,
    bindings: { actions: { tap: ['touch:1'] }, keyboardOnly: [] }
  });
  input.attach();
  return { input, source };
}

test('touch sources track begin, end and cancel phases with logical positions', () => {
  const source = new TouchSource(SURFACE);
  source.handle({ kind: 'press', control: 'touch:1', position: { x: 200, y: 150 } });
  assert.deepEqual(source.snapshotContacts(), [
    { id: '1', active: true, x: 200, y: 150 }
  ]);

  source.handle({ kind: 'interrupt', reason: 'touch-cancel', control: 'touch:1' });
  assert.equal(source.snapshotContacts()[0].active, false);

  source.handle({ kind: 'press', control: 'touch:1', position: { x: 100, y: 75 } });
  source.handle({ kind: 'release', control: 'touch:1', position: { x: 100, y: 75 } });
  assert.equal(source.snapshotContacts()[0].active, false);
});

test('begin and end of a bound contact produce one press and one release edge', () => {
  const { input, source } = harness();
  source.emitPress('touch:1', { position: { x: 100, y: 100 } }).flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.tap.active, true);
  assert.equal(input.snapshot.actions.tap.pressed, true);
  assert.deepEqual(input.snapshot.touches, [
    { id: '1', active: true, x: 100, y: 100 }
  ]);

  input.beginCycle();
  source.emitRelease('touch:1', { position: { x: 100, y: 100 } }).flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.tap.active, false);
  assert.equal(input.snapshot.actions.tap.released, true);
});

test('a cancelled contact clears silently with no release edge', () => {
  const { input, source } = harness();
  source.emitPress('touch:1').flush();
  input.beginCycle();

  source.emitInterruption('touch-cancel', { control: 'touch:1' }).flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.tap.active, false);
  assert.equal(input.snapshot.actions.tap.released, false);
  assert.equal(input.snapshot.actions.tap.pressed, false);
});

test('there is no artificial limit on tracked contacts', () => {
  const source = new TouchSource(SURFACE);
  for (let index = 1; index <= 12; index += 1) {
    source.handle({ kind: 'press', control: `touch:${index}`, position: { x: index, y: index } });
  }
  assert.equal(source.snapshotContacts().length, 12);
  assert.equal(source.heldIdentities.length, 12);
});
