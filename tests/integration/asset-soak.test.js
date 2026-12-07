import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AssetLoaderManager, LoaderKind } from '../../src/index.js';
import { jsonLoader } from '../../src/asset/loaders/json.js';

test('asset loader diagnostics/progress remain frozen and observational over 10000 reads', async () => {
  const m = new AssetLoaderManager({ capabilities: { 'text.read': async () => '{"ok":true}' } });
  m.registerAdapter(LoaderKind.JSON, jsonLoader);
  m.load('a', 'x', LoaderKind.JSON);
  await m.whenLoaded('a');
  const before = m.getState('a');
  for (let i = 0; i < 10000; i += 1) {
    const d = m.diagnostics;
    const p = m.progress;
    assert.ok(Object.isFrozen(d));
    assert.ok(Object.isFrozen(d.progressSummary));
    assert.ok(Object.isFrozen(p));
    assert.ok(Object.isFrozen(p.items));
    assert.equal(d.cacheSize, 1);
    assert.equal(p.loaded, 1);
  }
  const after = m.getState('a');
  assert.deepEqual(after.result, before.result);
  assert.equal(after.state, before.state);
});
