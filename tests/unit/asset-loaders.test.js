import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ASSET_ERROR_CODES, AssetLoaderManager, AssetState, LoaderKind } from '../../src/index.js';
import { createFakeCapabilities, deferred } from '../fakes/asset-capabilities.js';

function assertAssetError(fn, code) {
  return assert.rejects ? fn : fn; // not used
}

test('image, audio descriptor, and json loaders load via injected capabilities and preserve 007 states', async () => {
  const fake = createFakeCapabilities();
  const m = new AssetLoaderManager({ capabilities: fake.capabilities });
  m.registerAdapter(LoaderKind.IMAGE, (await import('../../src/asset/loaders/image.js')).imageLoader);
  m.registerAdapter(LoaderKind.AUDIO_DESCRIPTOR, (await import('../../src/asset/loaders/audio-descriptor.js')).audioDescriptorLoader);
  m.registerAdapter(LoaderKind.JSON, (await import('../../src/asset/loaders/json.js')).jsonLoader);

  const img = m.load('hero', { url: '/hero.png' }, LoaderKind.IMAGE);
  await m.whenLoaded('hero');
  const imgState = m.getState('hero');
  assert.equal(imgState.state, AssetState.LOADED);
  assert.equal(imgState.handle.id, img.id);
  assert.deepEqual(imgState.result.kind, 'image');

  m.load('level', '{"ok":true}', LoaderKind.JSON);
  await m.whenLoaded('level');
  const jsonState = m.getState('level');
  assert.equal(jsonState.state, AssetState.LOADED);
  assert.deepEqual(jsonState.result, { ok: true });

  m.load('sfx', { src: '/beep.wav', gain: 1 }, LoaderKind.AUDIO_DESCRIPTOR);
  await m.whenLoaded('sfx');
  const audioState = m.getState('sfx');
  assert.equal(audioState.state, AssetState.LOADED);
  assert.equal(audioState.result.src, '/beep.wav');
  assert.equal(audioState.result.resource.resolved, true);
  assert.ok(Object.isFrozen(audioState.result));
});

test('missing loader and missing capability reject atomically with stable codes', async () => {
  const m = new AssetLoaderManager({ capabilities: {} });
  assert.throws(() => m.load('hero', { url: '/h.png' }, LoaderKind.IMAGE), (e) => e.code === ASSET_ERROR_CODES.NO_LOADER && e.phase === 'load' && e.field === 'kind');
  assert.equal(m.progress.loaded, 0);
  assert.equal(m.progress.inFlight, 0);

  m.registerAdapter(LoaderKind.IMAGE, (await import('../../src/asset/loaders/image.js')).imageLoader);
  assert.throws(() => m.load('hero', { url: '/h.png' }, LoaderKind.IMAGE), (e) => e.code === ASSET_ERROR_CODES.CAPABILITY_UNAVAILABLE && e.field === 'capabilities');
  assert.equal(m.diagnostics.cacheSize, 0);
});

test('cached and in-flight duplicate loads reuse handle and make one capability call', async () => {
  const d = deferred();
  let calls = 0;
  const m = new AssetLoaderManager({ capabilities: { 'image.decode': async ({ source }) => { calls += 1; return d.promise.then(() => ({ source })); } } });
  m.registerAdapter(LoaderKind.IMAGE, (await import('../../src/asset/loaders/image.js')).imageLoader);

  const h1 = m.load('hero', { url: '/hero.png' }, LoaderKind.IMAGE);
  const h2 = m.load('hero', { url: '/hero.png' }, LoaderKind.IMAGE);
  assert.equal(h1, h2);
  assert.equal(calls, 1);
  assert.equal(m.progress.inFlight, 1);

  d.resolve();
  await m.whenLoaded('hero');
  const h3 = m.load('hero', { url: '/hero.png' }, LoaderKind.IMAGE);
  assert.equal(h3, h1);
  assert.equal(calls, 1);
  assert.equal(m.getState('hero').state, AssetState.LOADED);
});

test('JSON parse failure maps to PARSE_FAILED and failed 007 state', async () => {
  const m = new AssetLoaderManager({ capabilities: { 'text.read': async () => '{nope' } });
  m.registerAdapter(LoaderKind.JSON, (await import('../../src/asset/loaders/json.js')).jsonLoader);
  m.load('bad', 'x', LoaderKind.JSON);
  await m.whenLoaded('bad');
  const st = m.getState('bad');
  assert.equal(st.state, AssetState.FAILED);
  assert.equal(st.failure.code, ASSET_ERROR_CODES.PARSE_FAILED);
});
