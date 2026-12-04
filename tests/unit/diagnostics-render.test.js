import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RenderManager, RenderManagerState } from '../../src/index.js';
import { makeRenderOwner } from '../fakes/render-fixtures.js';

test('render diagnostics are frozen, observational, and cached until observable change', () => {
  const manager = new RenderManager();
  const d1 = manager.diagnostics;
  const d2 = manager.diagnostics;
  assert.equal(d1, d2);
  assert.ok(Object.isFrozen(d1));
  assert.ok(Object.isFrozen(d1.renderableIds));
  assert.equal(d1.state, RenderManagerState.DETACHED);
  manager.attach();
  const d3 = manager.diagnostics;
  assert.notEqual(d1, d3);
  assert.equal(d3.state, RenderManagerState.ACTIVE);
  const before = manager.diagnostics.lastOperation.sequence;
  manager.diagnostics;
  manager.diagnostics;
  assert.equal(manager.diagnostics.lastOperation.sequence, before);
});

test('diagnostics remain readable after disposal', () => {
  const manager = new RenderManager();
  manager.attach();
  manager.register({ owner: makeRenderOwner(), type: 'RECTANGLE', x: 0, y: 0, width: 1, height: 1 });
  manager.dispose();
  const d = manager.diagnostics;
  assert.equal(d.state, RenderManagerState.DISPOSED);
  assert.equal(d.renderableCount, 0);
  assert.ok(Object.isFrozen(d));
  assert.ok(Object.isFrozen(d.renderableIds));
  assert.equal(manager.diagnostics, d);
});
