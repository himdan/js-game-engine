import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FakeClock } from '../fakes/FakeClock.js';
import { Clock } from '../../src/time/Clock.js';
import { TimeService, MAX_DELTA_SECONDS } from '../../src/time/TimeService.js';

test('Clock reads from the injected source', () => {
  const clock = new Clock(() => 42);
  assert.equal(clock.now(), 42);
});

test('first frame after reset has zero delta', () => {
  const time = new TimeService(new FakeClock(100));
  time.reset(100);
  const record = time.tick(100);
  assert.equal(record.deltaTime, 0);
  assert.equal(record.frameNumber, 1);
  assert.equal(record.timestamp, 100);
});

test('delta is in seconds and is capped at 250 milliseconds', () => {
  const time = new TimeService(new FakeClock(0));
  time.reset(0);
  time.tick(0);
  const record = time.tick(60_000);
  assert.equal(record.deltaTime, MAX_DELTA_SECONDS);
  assert.equal(record.elapsedRuntime, MAX_DELTA_SECONDS);
  assert.equal(record.frameNumber, 2);
});

test('normal delta and fps are derived from timestamps', () => {
  const time = new TimeService(new FakeClock(0));
  time.reset(0);
  time.tick(0);
  const record = time.tick(16.67);
  assert.ok(Math.abs(record.deltaTime - 0.01667) < 1e-9);
  assert.ok(record.fps > 59 && record.fps < 61);
});

test('non-monotonic timestamp produces zero delta without reducing elapsed runtime', () => {
  const time = new TimeService(new FakeClock(0));
  time.reset(0);
  time.tick(100);
  const before = time.getSnapshot().elapsedRuntime;
  const record = time.tick(50);
  assert.equal(record.deltaTime, 0);
  assert.equal(record.elapsedRuntime, before);
});

test('timing record object is reused across ticks', () => {
  const time = new TimeService(new FakeClock(0));
  time.reset(0);
  const first = time.tick(0);
  const second = time.tick(16);
  assert.equal(first, second);
});
