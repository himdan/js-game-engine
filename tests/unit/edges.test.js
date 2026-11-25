import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InputEventQueue } from '../../src/input/InputEventQueue.js';
import { InputController } from '../../src/index.js';
import { FakeEventSource } from '../fakes/FakeEventSource.js';
import { FakeInputSurface } from '../fakes/FakeInputSurface.js';

function harness(bindings = { actions: { jump: ['Space'] }, keyboardOnly: [] }) {
  const source = new FakeEventSource();
  const input = new InputController({
    source,
    surface: new FakeInputSurface(),
    bindings
  });
  input.attach();
  return { input, source };
}

test('a press produces one edge and a release produces one edge', () => {
  const { input, source } = harness();
  source.emitPress('Space').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.jump.pressed, true);
  assert.equal(input.snapshot.actions.jump.released, false);

  input.beginCycle();
  assert.equal(input.snapshot.actions.jump.pressed, false);
  assert.equal(input.snapshot.actions.jump.active, true);

  source.emitRelease('Space').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.jump.released, true);
  assert.equal(input.snapshot.actions.jump.active, false);
});

test('auto-repeat signals on a held control never create new press edges', () => {
  const { input, source } = harness();
  source.emitPress('Space').emitPress('Space').emitPress('Space').flush();

  input.beginCycle();
  assert.equal(input.snapshot.actions.jump.pressed, true);
  input.beginCycle();
  assert.equal(input.snapshot.actions.jump.pressed, false);
  assert.equal(input.snapshot.actions.jump.active, true);
});

test('a press and release between two cycles yields both edges once', () => {
  const { input, source } = harness();
  source.emitPress('Space').emitRelease('Space').flush();

  input.beginCycle();
  assert.deepEqual(input.snapshot.actions.jump, {
    active: false,
    pressed: true,
    released: true
  });
  input.beginCycle();
  assert.deepEqual(input.snapshot.actions.jump, {
    active: false,
    pressed: false,
    released: false
  });
});

test('simultaneous presses of controls bound to one action yield one action edge', () => {
  const { input, source } = harness({
    actions: { confirm: ['KeyEnter', 'Space'] },
    keyboardOnly: []
  });
  source.emitPress('KeyEnter').emitPress('Space').flush();
  input.beginCycle();

  assert.equal(input.snapshot.actions.confirm.active, true);
  assert.equal(input.snapshot.actions.confirm.pressed, true);
  input.beginCycle();
  assert.equal(input.snapshot.actions.confirm.pressed, false);
});

test('edges are cleared after publication and never re-delivered', () => {
  const queue = new InputEventQueue();
  queue.push({ kind: 'press', control: 'Space', sequence: 1 });
  queue.push({ kind: 'release', control: 'Space', sequence: 2 });
  const events = queue.drain();
  const first = queue.deriveEdges(events, new Set());
  const second = queue.deriveEdges(queue.drain(), new Set());

  assert.equal(first.press.has('Space'), true);
  assert.equal(first.release.has('Space'), true);
  assert.equal(second.press.size, 0);
  assert.equal(second.release.size, 0);
});

test('out-of-order events with repeated timestamps follow sequence, not time', () => {
  const { input, source } = harness();
  source
    .emitPress('Space', { sequence: 3, timestamp: 100 })
    .emitRelease('Space', { sequence: 2, timestamp: 100 })
    .emitPress('Space', { sequence: 1, timestamp: 100 })
    .flush();

  input.beginCycle();
  assert.equal(input.snapshot.actions.jump.active, true);
  assert.equal(input.snapshot.actions.jump.pressed, true);
  assert.equal(input.snapshot.actions.jump.released, true);

  input.beginCycle();
  assert.equal(input.snapshot.actions.jump.pressed, false);
  assert.equal(input.snapshot.actions.jump.released, false);
});

test('equal sequences are broken by arrival order', () => {
  const { input, source } = harness();
  source
    .emitPress('Space', { sequence: 5 })
    .emitRelease('Space', { sequence: 5 })
    .flush();
  input.beginCycle();
  assert.deepEqual(input.snapshot.actions.jump, {
    active: false,
    pressed: true,
    released: true
  });
});
