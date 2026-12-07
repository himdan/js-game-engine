import { ASSET_ERROR_CODES, AssetError } from '../errors/AssetError.js';
import { AssetCache } from './AssetCache.js';
import { AssetDiagnostics } from './AssetDiagnostics.js';
import { AssetManager } from './AssetManager.js';
import { AssetProgress } from './AssetProgress.js';
import { DependencyGraph } from './DependencyGraph.js';
import { LoaderRegistry } from './LoaderRegistry.js';
import { AssetManagerState, LOADER_KINDS } from './config.js';

function isNonEmptyString(v) { return typeof v === 'string' && v.trim().length > 0; }
function err(code, message, phase, field, details) { return new AssetError(code, message, { phase, field, details }); }

export class AssetLoaderManager {
  constructor({ capabilities = {} } = {}) {
    this._state = AssetManagerState.DETACHED;
    this._assets = new AssetManager();
    this._registry = new LoaderRegistry();
    this._cache = new AssetCache();
    this._graph = new DependencyGraph();
    this._capabilities = { ...(capabilities ?? {}) };
    this._opSeq = 0;
    this._lastOperation = null;
    this._lastFailure = null;
    this._diagnosticsCache = null;
  }

  get state() { return this._state; }
  get assetManager() { return this._assets; }

  get progress() {
    return AssetProgress.snapshot(this._cache.entries());
  }

  get diagnostics() {
    if (!this._diagnosticsCache) {
      this._diagnosticsCache = AssetDiagnostics.loaderSnapshot({
        state: this._state,
        adapterKinds: this._registry.kinds(),
        cacheSize: this._cache.size(),
        progressSummary: this.progress,
        lastOperation: this._lastOperation,
        lastFailure: this._lastFailure
      });
    }
    return this._diagnosticsCache;
  }

  setCapabilities(capabilities) {
    this._assertNotDisposed('setCapabilities');
    if (capabilities === null || typeof capabilities !== 'object' || Array.isArray(capabilities)) {
      throw this._reject(err(ASSET_ERROR_CODES.INVALID_ADAPTER, 'Capabilities must be an object', 'setCapabilities', 'capabilities', null));
    }
    this._capabilities = { ...capabilities };
    this._record('setCapabilities', 'ok', 'setCapabilities', null, null, null);
    return this;
  }

  registerAdapter(kind, adapter) {
    this._assertNotDisposed('registerAdapter');
    const existing = this._registry.get(kind);
    if (existing) {
      const inFlight = this._cache.entries().some((e) => e.kind === kind && e.inFlight);
      if (inFlight) {
        throw this._reject(err(ASSET_ERROR_CODES.DUPLICATE_ADAPTER, `Cannot replace adapter '${kind}' while loads are in flight`, 'registerAdapter', 'kind', { kind }));
      }
    }
    try {
      this._registry.register(kind, adapter);
    } catch (e) {
      throw this._reject(e);
    }
    this._record('registerAdapter', 'ok', 'registerAdapter', kind, null, null);
    return this;
  }

  registerDependencies(key, dependencies) {
    this._assertNotDisposed('registerDependencies');
    const k = this._validateKey(key, 'registerDependencies');
    const deps = Array.isArray(dependencies) ? dependencies : null;
    if (deps === null || deps.some((d) => !isNonEmptyString(d))) {
      throw this._reject(err(ASSET_ERROR_CODES.INVALID_KEY, 'dependencies must be an array of non-empty strings', 'registerDependencies', 'dependencies', { key: k }));
    }
    this._graph.register(k, deps);
    this._record('registerDependencies', 'ok', 'registerDependencies', k, null, null);
    return this;
  }

  load(key, source, kind, options = {}) {
    this._assertNotDisposed('load');
    const k = this._validateKey(key, 'load');
    if (!LOADER_KINDS.includes(kind)) {
      throw this._reject(err(ASSET_ERROR_CODES.NO_LOADER, `Unknown loader kind '${String(kind)}'`, 'load', 'kind', { key: k, kind }));
    }
    const adapter = this._registry.get(kind);
    if (!adapter) {
      throw this._reject(err(ASSET_ERROR_CODES.NO_LOADER, `No loader registered for kind '${kind}'`, 'load', 'kind', { key: k, kind }));
    }
    for (const cap of adapter.capabilities) {
      if (typeof this._capabilities[cap] !== 'function') {
        throw this._reject(err(ASSET_ERROR_CODES.CAPABILITY_UNAVAILABLE, `Capability '${cap}' is unavailable`, 'load', 'capabilities', { key: k, capability: cap }));
      }
    }

    const existing = this._cache.get(k);
    if (existing) {
      this._record('load', 'ok', 'load', k, null, null);
      return existing.handle;
    }

    const deps = options.dependencies ?? this._graph.get(k);
    const depList = Array.isArray(deps) ? deps : [];
    // validate deps exist as known keys (cached/registered entries)
    for (const dep of depList) {
      if (!isNonEmptyString(dep)) {
        throw this._reject(err(ASSET_ERROR_CODES.INVALID_KEY, 'Dependency key must be a non-empty string', 'load', 'dependencies', { key: k, dependency: dep }), k);
      }
    }
    const known = new Set([k, ...this._cache.keys(), ...this._graph._deps.keys()]);
    for (const dep of depList) known.add(dep.trim());
    let order;
    try {
      if (options.dependencies !== undefined) this._graph.register(k, depList);
      // ensure all declared deps are known/cached
      for (const dep of (this._graph.get(k) ?? [])) {
        if (!this._cache.has(dep) && !this._graph._deps.has(dep)) {
          throw err(ASSET_ERROR_CODES.MISSING_DEPENDENCY, `Missing dependency '${dep}'`, 'resolve', 'dependencies', { key: k, dependency: dep });
        }
      }
      order = this._graph.resolve(k, new Set([k, ...this._cache.keys(), ...this._graph._deps.keys()]));
    } catch (e) {
      throw this._reject(e, k);
    }

    for (const depKey of order) {
      if (depKey === k) continue;
      const depEntry = this._cache.get(depKey);
      if (!depEntry) {
        throw this._reject(err(ASSET_ERROR_CODES.MISSING_DEPENDENCY, `Missing dependency '${depKey}'`, 'load', 'dependencies', { key: k, dependency: depKey }), k);
      }
      if (depEntry.state === 'FAILED') {
        throw this._reject(err(ASSET_ERROR_CODES.LOAD_FAILED, `Dependency '${depKey}' failed`, 'load', 'dependencies', { key: k, dependency: depKey }), k);
      }
    }

    let handle;
    try {
      handle = this._assets.register(k, source);
      this._assets.requestLoad(handle);
    } catch (e) {
      throw this._reject(e, k);
    }

    const entry = { key: k, kind, handle, state: 'LOADING', inFlight: true, dependencies: Object.freeze([...(deps ?? [])]), result: null, failure: null, promise: null };
    this._cache.set(entry);
    this._record('load', 'ok', 'load', k, null, null);

    const promise = (async () => {
      try {
        // wait for dependency promises if any
        for (const depKey of order) {
          if (depKey === k) continue;
          const depEntry = this._cache.get(depKey);
          if (depEntry?.promise) await depEntry.promise;
          const after = this._cache.get(depKey);
          if (!after || after.state === 'FAILED') {
            throw err(ASSET_ERROR_CODES.LOAD_FAILED, `Dependency '${depKey}' did not load`, 'load', 'dependencies', { key: k, dependency: depKey });
          }
        }
        const payload = await adapter.load({ key: k, source, capabilities: this._capabilities });
        if (this._cache.get(k) !== entry) return entry.handle;
        entry.result = payload;
        entry.state = 'LOADED';
        entry.inFlight = false;
        this._assets.complete(handle, payload);
        this._invalidate();
        return handle;
      } catch (cause) {
        if (this._cache.get(k) !== entry) return entry.handle;
        const failure = cause instanceof AssetError ? cause : err(ASSET_ERROR_CODES.LOAD_FAILED, cause?.message ?? String(cause), 'load', 'source', { key: k });
        entry.failure = Object.freeze({ code: failure.code, message: failure.message, phase: failure.phase ?? 'load', field: failure.field ?? null, key: k });
        entry.state = 'FAILED';
        entry.inFlight = false;
        try { this._assets.fail(handle, { code: failure.code, message: failure.message }); } catch {}
        this._lastFailure = AssetDiagnostics.loaderFailure({ code: failure.code, message: failure.message, phase: failure.phase ?? 'load', field: failure.field ?? null, key: k });
        this._invalidate();
        return handle;
      }
    })();
    entry.promise = promise;
    return handle;
  }

  whenLoaded(key) {
    const k = this._validateKey(key, 'whenLoaded');
    const entry = this._cache.get(k);
    if (!entry) throw this._reject(err(ASSET_ERROR_CODES.UNKNOWN_ASSET, `Unknown asset '${k}'`, 'whenLoaded', 'key', { key: k }), k);
    return entry.promise ?? Promise.resolve(entry.handle);
  }

  getState(key) {
    const k = this._validateKey(key, 'getState');
    const entry = this._cache.get(k);
    if (!entry) {
      throw this._reject(err(ASSET_ERROR_CODES.UNKNOWN_ASSET, `Unknown asset '${k}'`, 'getState', 'key', { key: k }), k);
    }
    this._record('getState', 'ok', 'getState', k, null, null);
    return Object.freeze({ key: entry.key, kind: entry.kind, state: entry.state, handle: entry.handle, result: entry.result, failure: entry.failure });
  }

  unload(key) {
    this._assertNotDisposed('unload');
    const k = this._validateKey(key, 'unload');
    const entry = this._cache.get(k);
    if (!entry) {
      throw this._reject(err(ASSET_ERROR_CODES.UNKNOWN_ASSET, `Unknown asset '${k}'`, 'unload', 'key', { key: k }), k);
    }
    try { this._assets.release(entry.handle); } catch {}
    this._cache.delete(k);
    this._record('unload', 'ok', 'unload', k, null, null);
    return this;
  }

  attach() { if (this._state === AssetManagerState.DISPOSED) throw this._reject(err(ASSET_ERROR_CODES.MANAGER_DISPOSED, 'Manager disposed', 'attach', 'state', null)); this._state = AssetManagerState.ACTIVE; this._assets.attach(); this._record('attach','ok','attach',null,null,null); return this; }
  suspend() { if (this._state === AssetManagerState.DISPOSED) throw this._reject(err(ASSET_ERROR_CODES.MANAGER_DISPOSED, 'Manager disposed', 'suspend', 'state', null)); if (this._state === AssetManagerState.SUSPENDED) return this; if (this._state !== AssetManagerState.ACTIVE) throw this._reject(err(ASSET_ERROR_CODES.INVALID_TRANSITION, `Cannot suspend from ${this._state}`, 'suspend', 'state', { from: this._state })); this._state = AssetManagerState.SUSPENDED; this._assets.suspend(); this._record('suspend','ok','suspend',null,null,null); return this; }
  resume() { if (this._state === AssetManagerState.DISPOSED) throw this._reject(err(ASSET_ERROR_CODES.MANAGER_DISPOSED, 'Manager disposed', 'resume', 'state', null)); if (this._state === AssetManagerState.ACTIVE) return this; if (this._state !== AssetManagerState.SUSPENDED) throw this._reject(err(ASSET_ERROR_CODES.INVALID_TRANSITION, `Cannot resume from ${this._state}`, 'resume', 'state', { from: this._state })); this._state = AssetManagerState.ACTIVE; this._assets.resume(); this._record('resume','ok','resume',null,null,null); return this; }

  dispose() {
    if (this._state === AssetManagerState.DISPOSED) return this;
    this._state = AssetManagerState.DISPOSED;
    for (const e of this._cache.entries()) { try { this._assets.release(e.handle); } catch {} }
    this._cache.clear();
    this._graph.clear();
    try { this._assets.dispose(); } catch {}
    this._record('dispose', 'ok', 'dispose', null, null, null);
    return this;
  }

  _validateKey(key, phase) {
    if (!isNonEmptyString(key)) {
      throw this._reject(err(ASSET_ERROR_CODES.INVALID_KEY, 'Asset key must be a non-empty string', phase, 'key', { key }));
    }
    return key.trim();
  }

  _assertNotDisposed(phase) {
    if (this._state === AssetManagerState.DISPOSED) {
      throw this._reject(err(ASSET_ERROR_CODES.MANAGER_DISPOSED, 'AssetLoaderManager is disposed', phase, 'state', { state: this._state }));
    }
  }

  _record(operation, outcome, phase, key, code, field) {
    this._opSeq += 1;
    this._lastOperation = AssetDiagnostics.loaderOperation({ sequence: this._opSeq, operation, key, outcome, code, phase, field });
    this._invalidate();
  }

  _reject(error, key = null) {
    const code = error?.code ?? ASSET_ERROR_CODES.LOAD_FAILED;
    const phase = error?.phase ?? 'load';
    const field = error?.field ?? null;
    const message = error?.message ?? String(error);
    this._opSeq += 1;
    this._lastOperation = AssetDiagnostics.loaderOperation({ sequence: this._opSeq, operation: phase, key, outcome: 'rejected', code, phase, field });
    this._lastFailure = AssetDiagnostics.loaderFailure({ code, message, phase, field, key });
    this._invalidate();
    if (error instanceof AssetError) return error;
    return err(code, message, phase, field, { key });
  }

  _invalidate() { this._diagnosticsCache = null; }
}
