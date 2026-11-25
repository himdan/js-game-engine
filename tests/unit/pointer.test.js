import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InputController } from '../../src/index.js';
import { toLogicalPosition } from '../../src/input/PointerSource.js';
import { FakeEventSource } from '../fakes/FakeEventSource.js';
import { FakeInputSurface } from '../fakes/FakeInputSurface.js';

function harness(surface = new FakeInputSurface()) {
  const source = new FakeEventSource();
  const input = new InputController({
    source,
    surface,
    bindings: {
      actions: { click: ['button:0'], move: ['KeyM'] },
      keyboardOnly: []
    }
  });
  input.attach();
  return { input, source };
}

test('raw positions translate into logical coordinates at two scales', () => {
  const one = new FakeInputSurface({
    logicalWidth: 800,
    logicalHeight: 600,
    bounds: { left: 0, top: 0, width: 800, height: 600 }
  });
  const two = new FakeInputSurface({
    logicalWidth: 400,
    logicalHeight: 300,
    bounds: { left: 100, top: 50, width: 800, height: 600 }
  });

  assert.deepEqual(toLogicalPosition(one, { x: 400, y: 300 }), {
    x: 400,
    y: 300,
    inside: true
  });
  const scaled = toLogicalPosition(two, { x: 500, y: 350 });
  assert.ok(Math.abs(scaled.x - 200) <= 1);
  assert.ok(Math.abs(scaled.y - 150) <= 1);
  assert.equal(scaled.inside, true);
});

test('out-of-surface coordinates are reported without clamping', () => {
  const surface = new FakeInputSurface();
  const outside = toLogicalPosition(surface, { x: 900, y: -10 });
  assert.equal(outside.x, 900);
  assert.equal(outside.y, -10);
  assert.equal(outside.inside, false);
});

test('a bound pointer button produces one press and one release edge', () => {
  const { input, source } = harness();
  source.emitPress('button:0').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.click.active, true);
  assert.equal(input.snapshot.actions.click.pressed, true);

  input.beginCycle();
  assert.equal(input.snapshot.actions.click.pressed, false);

  source.emitRelease('button:0').flush();
  input.beginCycle();
  assert.equal(input.snapshot.actions.click.released, true);
  assert.equal(input.snapshot.actions.click.active, false);
});

test('movement without a pressed button changes position only', () => {
  const { input, source } = harness();
  source.emitMove({ x: 200, y: 100 }).flush();
  input.beginCycle();
  assert.deepEqual(input.snapshot.pointer, { x: 200, y: 100, inside: true });
  assert.equal(input.snapshot.actions.click.active, false);
  assert.equal(input.snapshot.actions.click.pressed, false);
});
