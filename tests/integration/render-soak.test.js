import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RenderManager } from '../../src/index.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { makeRenderOwner } from '../fakes/render-fixtures.js';

test('render soak: many renderables/frames and 10,000 observational diagnostics reads', () => {
  const manager = new RenderManager();
  manager._state = 'ACTIVE';
  for (let i = 0; i < 200; i += 1) {
    if (i % 2) {
      manager.register({ owner: makeRenderOwner(i), type: 'CIRCLE', x: i, y: i, radius: 1, layer: i % 5, zIndex: i });
    } else {
      manager.register({ owner: makeRenderOwner(i), type: 'RECTANGLE', x: i, y: i, width: 2, height: 2, layer: i % 5, zIndex: i });
    }
  }
  const renderer = new FakeRenderer();
  for (let frame = 0; frame < 100; frame += 1) {
    manager.renderFrame(renderer);
  }
  const before = manager.diagnostics;
  const beforeIds = [...before.renderableIds];
  const beforeOp = before.lastOperation?.sequence;
  const beforeFailure = before.lastFailure?.sequence ?? null;
  const beforeDrawn = before.drawnLastFrame;
  const beforeSkipped = before.skippedLastFrame;
  const beforeCount = before.renderableCount;
  for (let i = 0; i < 10000; i += 1) {
    const d = manager.diagnostics;
    assert.ok(Object.isFrozen(d));
    assert.ok(Object.isFrozen(d.renderableIds));
  }
  const after = manager.diagnostics;
  assert.deepEqual([...after.renderableIds], beforeIds);
  assert.equal(after.lastOperation?.sequence, beforeOp);
  assert.equal(after.lastFailure?.sequence ?? null, beforeFailure);
  assert.equal(after.drawnLastFrame, beforeDrawn);
  assert.equal(after.skippedLastFrame, beforeSkipped);
  assert.equal(after.renderableCount, beforeCount);
});
