import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ASSET_ERROR_CODES, AssetLoaderManager, LoaderKind } from '../../src/index.js';
import { imageLoader } from '../../src/asset/loaders/image.js';
import { createFakeCapabilities } from '../fakes/asset-capabilities.js';

test('dependency ordering resolves deps first and cycle/missing reject atomically', async () => {
  const fake = createFakeCapabilities();
  const m = new AssetLoaderManager({ capabilities: fake.capabilities });
  m.registerAdapter(LoaderKind.IMAGE, imageLoader);

  // load dependency first, then dependent
  m.load('tex', { url: '/t.png' }, LoaderKind.IMAGE);
  await m.whenLoaded('tex');
  m.registerDependencies('sprite', ['tex']);
  m.load('sprite', { url: '/s.png' }, LoaderKind.IMAGE);
  await m.whenLoaded('sprite');
  assert.equal(m.getState('sprite').state, 'LOADED');
  assert.equal(m.getState('tex').state, 'LOADED');

  // missing dependency
  const m2 = new AssetLoaderManager({ capabilities: fake.capabilities });
  m2.registerAdapter(LoaderKind.IMAGE, imageLoader);
  m2.registerDependencies('a', ['missing']);
  assert.throws(() => m2.load('a', { url: '/a.png' }, LoaderKind.IMAGE), (e) => e.code === ASSET_ERROR_CODES.MISSING_DEPENDENCY);
  assert.equal(m2.progress.inFlight, 0);
  assert.equal(m2.diagnostics.cacheSize, 0);

  // cycle
  const m3 = new AssetLoaderManager({ capabilities: fake.capabilities });
  m3.registerAdapter(LoaderKind.IMAGE, imageLoader);
  m3.registerDependencies('a', ['b']);
  m3.registerDependencies('b', ['a']);
  assert.throws(() => m3.load('a', { url: '/a.png' }, LoaderKind.IMAGE), (e) => e.code === ASSET_ERROR_CODES.DEPENDENCY_CYCLE);
  assert.equal(m3.diagnostics.cacheSize, 0);
});
