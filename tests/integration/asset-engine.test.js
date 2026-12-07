import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ASSET_ERROR_CODES,
  AssetManager,
  AssetManagerState,
  AssetState,
  CameraManager,
  Engine,
  EngineError,
  EntityManager,
  InputController,
  SceneManager,
  TransformManager
} from '../../src/index.js';
import { FakeClock } from '../fakes/FakeClock.js';
import { FakeDocument } from '../fakes/FakeDocument.js';
import { FakeEventSource } from '../fakes/FakeEventSource.js';
import { FakeFrameScheduler } from '../fakes/FakeFrameScheduler.js';
import { FakeInputSurface } from '../fakes/FakeInputSurface.js';
import { FakeRenderer } from '../fakes/FakeRenderer.js';
import { FakeRenderingSurface } from '../fakes/FakeRenderingSurface.js';
import { FakeScene } from '../fakes/FakeScene.js';

function harness(dependencies = {}) {
  const surface = new FakeRenderingSurface();
  const scheduler = new FakeFrameScheduler();
  const renderer = new FakeRenderer();
  const documentObject = new FakeDocument({
    elements: new Map([['#game', surface]])
  });
  const engine = new Engine(
    { canvas: '#game' },
    {
      document: documentObject,
      clock: new FakeClock(0),
      scheduler,
      renderer,
      logger: { debug() {} },
      ...dependencies
    }
  );
  return { engine, scheduler, renderer, document: documentObject };
}

function populatedManager() {
  const manager = new AssetManager();
  const result = { texture: { width: 64 } };
  const pending = manager.register('pending', { locator: 'pending.png' });
  const loaded = manager.register('loaded', { locator: 'loaded.png' });
  const failed = manager.register('failed', { locator: 'failed.png' });
  manager.requestLoad(loaded);
  manager.complete(loaded, result);
  manager.requestLoad(failed);
  manager.fail(failed, { code: 'DECODE_FAILED', message: 'Unable to decode' });
  return { manager, pending, loaded, failed, result };
}

function assertAssetError(operation, code, field) {
  assert.throws(
    operation,
    (error) => {
      assert.equal(error.name, 'AssetError');
      assert.equal(error.code, code);
      assert.equal(error.field, field);
      return true;
    }
  );
}

test('attachAssets maps lifecycle without changing asset snapshots', async () => {
  const { engine, document: documentObject } = harness();
  const { manager, pending, loaded, failed, result } = populatedManager();
  const snapshots = [
    manager.getState(pending),
    manager.getState(loaded),
    manager.getState(failed)
  ];
  const infoKeys = Object.keys(engine.info);

  assert.equal(engine.assets, null);
  assert.equal(engine.attachAssets(manager), engine);
  assert.equal(engine.assets, manager);
  assert.throws(
    () => engine.attachAssets(new AssetManager()),
    (error) => error instanceof EngineError && error.code === 'INVALID_TRANSITION'
  );

  await engine.initialize();
  assert.equal(manager.state, AssetManagerState.ACTIVE);
  assert.throws(
    () => engine.attachAssets(new AssetManager()),
    (error) => error instanceof EngineError && error.code === 'INVALID_TRANSITION'
  );

  engine.start();
  assert.equal(manager.state, AssetManagerState.ACTIVE);

  for (let cycle = 0; cycle < 100; cycle += 1) {
    engine.pause();
    assert.equal(manager.state, AssetManagerState.SUSPENDED);
    assert.deepEqual(manager.getState(pending), snapshots[0]);
    assert.deepEqual(manager.getState(loaded), snapshots[1]);
    assert.deepEqual(manager.getState(failed), snapshots[2]);
    assert.deepEqual(Object.keys(engine.info), infoKeys);

    engine.resume();
    assert.equal(manager.state, AssetManagerState.ACTIVE);
    assert.deepEqual(manager.getState(pending), snapshots[0]);
  }

  documentObject.setVisibility(true);
  assert.equal(manager.state, AssetManagerState.SUSPENDED);
  assert.equal(manager.getState(loaded).result, result);
  documentObject.setVisibility(false);
  assert.equal(manager.state, AssetManagerState.ACTIVE);

  engine.stop();
  assert.equal(manager.state, AssetManagerState.SUSPENDED);
  assert.deepEqual(manager.getState(pending), snapshots[0]);
  assert.deepEqual(manager.getState(loaded), snapshots[1]);
  assert.deepEqual(manager.getState(failed), snapshots[2]);
  assert.equal(manager.getState(loaded).state, AssetState.LOADED);
  assert.equal(manager.getState(failed).state, AssetState.FAILED);
  assert.deepEqual(Object.keys(engine.info), infoKeys);

  engine.dispose();
  assert.equal(manager.state, AssetManagerState.DISPOSED);
  assert.equal(engine.assets.diagnostics, manager.diagnostics);
  assert.equal(manager.diagnostics.state, AssetManagerState.DISPOSED);
  assert.equal(manager.diagnostics.assetCount, 0);
  assert.deepEqual([...manager.diagnostics.assetIds], []);
  for (const handle of [pending, loaded, failed]) {
    assertAssetError(
      () => manager.getState(handle),
      ASSET_ERROR_CODES.ASSET_DESTROYED,
      'target'
    );
  }
  assert.deepEqual(Object.keys(engine.info), infoKeys);
});

test('attachAssets works in either attachment order', async () => {
  const { engine } = harness();
  const entities = new EntityManager();
  const cameras = new CameraManager();
  const manager = new AssetManager();
  const handle = manager.register('hero', { locator: 'hero.png' });

  assert.equal(engine.attachAssets(manager), engine);
  assert.equal(engine.attachCameras(cameras), engine);
  assert.equal(engine.attachEntities(entities), engine);
  await engine.initialize();

  assert.equal(entities.state, 'ACTIVE');
  assert.equal(cameras.state, 'ACTIVE');
  assert.equal(manager.state, AssetManagerState.ACTIVE);
  assert.equal(manager.getState(handle).state, AssetState.PENDING);
  engine.dispose();
});

test('engine disposal places assets after cameras and before renderer', async () => {
  const { engine, renderer } = harness();
  const scenes = new SceneManager();
  const entities = new EntityManager();
  const transforms = new TransformManager();
  const cameras = new CameraManager();
  const assets = new AssetManager();
  const input = new InputController({
    source: new FakeEventSource(),
    surface: new FakeInputSurface()
  });
  const entity = entities.createEntity();
  transforms.register(entity);
  cameras.register(entity);
  assets.register('hero', { locator: 'hero.png' });
  scenes.register(new FakeScene('root'));

  const order = [];
  const wrap = (target, name) => {
    const original = target.dispose.bind(target);
    target.dispose = (...args) => {
      order.push(name);
      return original(...args);
    };
  };
  wrap(scenes, 'scenes');
  wrap(entities, 'entities');
  wrap(transforms, 'transforms');
  wrap(cameras, 'cameras');
  wrap(assets, 'assets');
  wrap(renderer, 'renderer');
  wrap(input, 'input');

  engine.attachScenes(scenes);
  engine.attachEntities(entities);
  engine.attachTransforms(transforms);
  engine.attachCameras(cameras);
  engine.attachAssets(assets);
  engine.attachInput(input);
  await engine.initialize();
  engine.start();
  engine.dispose();

  assert.deepEqual(order, [
    'scenes',
    'entities',
    'transforms',
    'cameras',
    'assets',
    'renderer',
    'input'
  ]);
  assert.equal(assets.state, AssetManagerState.DISPOSED);
  assert.equal(assets.diagnostics.lastOperation.operation, 'dispose');
  const repeatedSequence = assets.diagnostics.lastOperation.sequence;
  assets.dispose();
  assert.equal(assets.diagnostics.lastOperation.sequence, repeatedSequence);
});

test('engine without an attached asset manager behaves as before', async () => {
  const { engine } = harness();
  const infoKeys = Object.keys(engine.info);

  assert.equal(engine.assets, null);
  await engine.initialize();
  engine.start();
  engine.pause();
  engine.resume();
  engine.stop();
  engine.dispose();

  assert.deepEqual(Object.keys(engine.info), infoKeys);
  assert.equal(engine.assets, null);
});

import { AssetLoaderManager, LoaderKind } from '../../src/index.js';
import { imageLoader } from '../../src/asset/loaders/image.js';
import { createFakeCapabilities } from '../fakes/asset-capabilities.js';

test('016 loader manager loads via injected capabilities (additive, no engine.info pollution)', async () => {
  const fake = createFakeCapabilities();
  const m = new AssetLoaderManager({ capabilities: fake.capabilities });
  m.registerAdapter(LoaderKind.IMAGE, imageLoader);
  const handle = m.load('hero', { url: '/hero.png' }, LoaderKind.IMAGE);
  await m.whenLoaded('hero');
  const state = m.getState('hero');
  assert.equal(state.handle, handle);
  assert.equal(state.state, 'LOADED');
  assert.equal(m.diagnostics.cacheSize, 1);
  assert.deepEqual([...m.diagnostics.adapterKinds], ['image']);

  const engine = new Engine({ canvas: '#game' }, {
    document: new FakeDocument({ elements: new Map([['#game', new FakeRenderingSurface()]]) }),
    clock: new FakeClock(0),
    scheduler: new FakeFrameScheduler(),
    renderer: new FakeRenderer(),
    logger: { debug() {} }
  });
  const keys = Object.keys(engine.info);
  assert.ok(keys.includes('state'));
  assert.equal('adapterKinds' in engine.info, false);
  assert.equal('cacheSize' in engine.info, false);
  assert.equal('progressSummary' in engine.info, false);
});
