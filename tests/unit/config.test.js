import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EngineError } from '../../src/errors/EngineError.js';
import { normalizeConfig } from '../../src/config/EngineConfig.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';

function capturingLogger() {
  const notices = [];
  return { notices, debug: (notice) => notices.push(notice) };
}

test('applies documented defaults', () => {
  const surface = new FakeRenderingSurface();
  const { config, diagnostics } = normalizeConfig({ canvas: surface }, capturingLogger());

  assert.equal(config.width, 1280);
  assert.equal(config.height, 720);
  assert.equal(config.backgroundColor, '#000000');
  assert.equal(config.targetFPS, 60);
  assert.deepEqual(config.rendering, { backend: 'canvas2d' });
  assert.equal(config.debug, false);
  assert.equal(config.autoStart, false);
  assert.equal(config.backgroundBehavior, 'suspend');
  assert.equal(diagnostics.length, 0);
  assert.ok(Object.isFrozen(config));
});

test('applies valid overrides for all supported fields', () => {
  const surface = new FakeRenderingSurface();
  const { config } = normalizeConfig(
    {
      canvas: surface,
      width: 640,
      height: 480,
      backgroundColor: '#ffffff',
      targetFPS: 120,
      rendering: { backend: 'canvas2d' },
      debug: true,
      autoStart: true,
      backgroundBehavior: 'continue'
    },
    capturingLogger()
  );

  assert.equal(config.width, 640);
  assert.equal(config.height, 480);
  assert.equal(config.targetFPS, 120);
  assert.equal(config.debug, true);
  assert.equal(config.autoStart, true);
  assert.equal(config.backgroundBehavior, 'continue');
});

test('falls back for invalid targetFPS and debug with emitted diagnostics', () => {
  const surface = new FakeRenderingSurface();
  const logger = capturingLogger();
  const { config, diagnostics } = normalizeConfig(
    { canvas: surface, targetFPS: 0, debug: 'yes' },
    logger
  );

  assert.equal(config.targetFPS, 60);
  assert.equal(config.debug, false);
  assert.deepEqual(
    diagnostics.map((item) => item.field),
    ['targetFPS', 'debug']
  );
  assert.equal(logger.notices.length, 2);
  assert.equal(logger.notices[0].code, 'CONFIG_FALLBACK');
});

test('rejects invalid width, height and missing canvas', () => {
  const surface = new FakeRenderingSurface();
  for (const input of [
    { canvas: surface, width: 0 },
    { canvas: surface, height: Number.NaN },
    {}
  ]) {
    assert.throws(
      () => normalizeConfig(input, capturingLogger()),
      (error) => error instanceof EngineError && error.code === 'INVALID_CONFIG'
    );
  }
});

test('rejects unsupported rendering, background behavior and unknown keys', () => {
  const surface = new FakeRenderingSurface();
  for (const input of [
    { canvas: surface, rendering: { backend: 'webgl' } },
    { canvas: surface, backgroundBehavior: 'pause' },
    { canvas: surface, surprise: true }
  ]) {
    assert.throws(
      () => normalizeConfig(input, capturingLogger()),
      (error) => error instanceof EngineError && error.code === 'INVALID_CONFIG'
    );
  }
});

test('rejects non-boolean autoStart', () => {
  const surface = new FakeRenderingSurface();
  assert.throws(
    () => normalizeConfig({ canvas: surface, autoStart: 'yes' }, capturingLogger()),
    (error) => error instanceof EngineError && error.code === 'INVALID_CONFIG'
  );
});
