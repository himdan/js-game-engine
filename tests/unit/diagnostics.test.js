import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RuntimeDiagnostics } from '../../src/diagnostics/RuntimeDiagnostics.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { TimeService } from '../../src/time/TimeService.js';

function createDiagnostics() {
  const time = new TimeService(new FakeClock(0));
  const config = Object.freeze({
    targetFPS: 60,
    width: 1280,
    height: 720
  });
  const diagnostics = new RuntimeDiagnostics(time, config);
  time.reset(0);
  time.tick(0);
  return { diagnostics, time };
}

test('snapshot exposes every documented field', () => {
  const { diagnostics } = createDiagnostics();
  const snapshot = diagnostics.snapshot('RUNNING');

  assert.deepEqual(Object.keys(snapshot).sort(), [
    'canvasHeight',
    'canvasWidth',
    'deltaTime',
    'elapsedRuntime',
    'fps',
    'frameNumber',
    'state',
    'targetFPS'
  ]);
  assert.equal(snapshot.state, 'RUNNING');
  assert.equal(snapshot.frameNumber, 1);
  assert.equal(snapshot.targetFPS, 60);
  assert.equal(snapshot.canvasWidth, 1280);
  assert.equal(snapshot.canvasHeight, 720);
});

test('snapshot is frozen and external writes do not mutate internal state', () => {
  const { diagnostics } = createDiagnostics();
  const snapshot = diagnostics.snapshot('RUNNING');

  assert.ok(Object.isFrozen(snapshot));
  assert.equal(Reflect.set(snapshot, 'frameNumber', 999), false);
  assert.equal(snapshot.frameNumber, 1);
  assert.throws(() => {
    snapshot.state = 'DISPOSED';
  }, TypeError);
  assert.equal(diagnostics.snapshot('RUNNING').state, 'RUNNING');
});

test('snapshot is cached until the frame or state changes', () => {
  const { diagnostics, time } = createDiagnostics();
  const first = diagnostics.snapshot('RUNNING');
  assert.equal(diagnostics.snapshot('RUNNING'), first);

  const paused = diagnostics.snapshot('PAUSED');
  assert.notEqual(paused, first);
  assert.equal(paused.state, 'PAUSED');

  time.tick(16);
  const nextFrame = diagnostics.snapshot('PAUSED');
  assert.notEqual(nextFrame, paused);
  assert.equal(nextFrame.frameNumber, 2);
  assert.ok(Math.abs(nextFrame.deltaTime - 0.016) < 1e-9);
});

test('diagnostics are observational and never alter timing values', () => {
  const { diagnostics, time } = createDiagnostics();
  const before = time.getSnapshot().elapsedRuntime;
  diagnostics.snapshot('RUNNING');
  assert.equal(time.getSnapshot().elapsedRuntime, before);
});
