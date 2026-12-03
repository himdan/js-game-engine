import { ASSET_ERROR_CODES, AssetError } from '../errors/AssetError.js';
import { Asset } from './Asset.js';
import { AssetDiagnostics } from './AssetDiagnostics.js';
import {
  candidateAssetId,
  resolveTarget,
  stateSnapshot,
  validateFailure,
  validateName,
  validateSettleTarget,
  validateSource
} from './AssetValidation.js';
import { AssetManagerState, AssetState } from './config.js';

/** Registry, validation authority, lifecycle owner and diagnostics publisher for assets. */
export class AssetManager {
  constructor() {
    this._state = AssetManagerState.DETACHED;
    this._registry = new Map();
    this._nameIndex = new Map();
    this._retired = new Map();
    this._nextId = 0;
    this._operationSequence = 0;
    this._lastOperation = null;
    this._lastFailure = null;
    this._diagnosticsCache = null;
  }

  get state() {
    return this._state;
  }

  get assetIds() {
    return Object.freeze([...this._registry.keys()]);
  }

  get diagnostics() {
    if (this._diagnosticsCache === null) {
      this._diagnosticsCache = AssetDiagnostics.fromManager(this);
    }
    return this._diagnosticsCache;
  }

  register(name, source) {
    let assetId = null;
    let handle = null;
    try {
      this._assertNotDisposed('register');
      const normalizedName = validateName(name, 'register');
      const validSource = validateSource(source, 'register');
      if (this._nameIndex.has(normalizedName)) {
        throw this._error(`Asset '${normalizedName}' is already registered`, {
          code: ASSET_ERROR_CODES.DUPLICATE_ASSET,
          phase: 'register',
          field: 'name',
          details: { name: normalizedName }
        });
      }

      this._nextId += 1;
      assetId = this._nextId;
      const record = {
        id: assetId,
        name: normalizedName,
        source: validSource,
        state: AssetState.PENDING,
        result: null,
        failure: null,
        released: false,
        handle: null
      };
      record.handle = new Asset(assetId, normalizedName, this, record);
      this._registry.set(assetId, record);
      this._nameIndex.set(normalizedName, assetId);
      handle = record.handle;
    } catch (error) {
      this._reject('register', error, { assetId });
    }
    this._recordOperation('register', { assetId });
    return handle;
  }

  hasAsset(target) {
    try {
      const record = resolveTarget(target, this, 'hasAsset');
      return (
        this._registry.get(record.id) === record &&
        this._nameIndex.get(record.name) === record.id &&
        record.released === false
      );
    } catch {
      return false;
    }
  }

  getState(target) {
    let assetId = candidateAssetId(target);
    try {
      const record = resolveTarget(target, this, 'getState');
      assetId = record.id;
      return stateSnapshot(record);
    } catch (error) {
      this._reject('getState', error, { assetId });
    }
  }

  requestLoad(target) {
    let assetId = candidateAssetId(target);
    try {
      this._assertNotDisposed('requestLoad');
      const record = resolveTarget(target, this, 'requestLoad');
      assetId = record.id;
      if (record.state !== AssetState.PENDING) {
        throw this._error(`Asset '${assetId}' has already requested loading`, {
          code: ASSET_ERROR_CODES.ALREADY_LOADING,
          phase: 'requestLoad',
          field: 'target',
          details: { assetId, state: record.state }
        });
      }
      record.state = AssetState.LOADING;
    } catch (error) {
      this._reject('requestLoad', error, { assetId });
    }
    this._recordOperation('requestLoad', { assetId });
    return this;
  }

  complete(target, result) {
    return this._settle(target, 'complete', (record, assetId) => {
      record.result = result === undefined ? null : result;
      record.state = AssetState.LOADED;
    });
  }

  fail(target, failure) {
    return this._settle(target, 'fail', (record, assetId) => {
      const normalized = validateFailure(failure, 'fail', { assetId });
      record.failure = normalized;
      record.state = AssetState.FAILED;
    });
  }

  release(target) {
    let assetId = candidateAssetId(target);
    try {
      this._assertNotDisposed('release');
      const record = resolveTarget(target, this, 'release');
      assetId = record.id;
      this._registry.delete(assetId);
      this._nameIndex.delete(record.name);
      this._retired.set(assetId, { released: true, destroyed: false });
      record.released = true;
      record.result = null;
      record.failure = null;
    } catch (error) {
      this._reject('release', error, { assetId });
    }
    this._recordOperation('release', { assetId });
    return this;
  }

  attach() {
    return this._transition(
      'attach',
      [AssetManagerState.DETACHED],
      AssetManagerState.ACTIVE
    );
  }

  suspend() {
    return this._transition(
      'suspend',
      [AssetManagerState.ACTIVE],
      AssetManagerState.SUSPENDED
    );
  }

  resume() {
    return this._transition(
      'resume',
      [AssetManagerState.SUSPENDED],
      AssetManagerState.ACTIVE
    );
  }

  dispose() {
    if (this._state === AssetManagerState.DISPOSED) {
      return this;
    }
    try {
      for (const [assetId, record] of this._registry) {
        this._retired.set(assetId, { released: true, destroyed: true });
        record.released = true;
        record.result = null;
        record.failure = null;
      }
      this._registry.clear();
      this._nameIndex.clear();
      this._state = AssetManagerState.DISPOSED;
    } catch (error) {
      this._reject('dispose', error);
    }
    this._recordOperation('dispose');
    return this;
  }

  _settle(target, operation, apply) {
    let assetId = candidateAssetId(target);
    try {
      this._assertNotDisposed(operation);
      assetId = validateSettleTarget(target, this, operation);
      const record = this._registry.get(assetId);
      if (record === undefined || record.released === true || record.state !== AssetState.LOADING) {
        return this;
      }
      apply(record, assetId);
    } catch (error) {
      this._reject(operation, error, { assetId });
    }
    this._recordOperation(operation, { assetId });
    return this;
  }

  _transition(operation, allowedFrom, to) {
    try {
      this._assertNotDisposed('lifecycle');
      if (this._state === to) {
        return this;
      }
      if (!allowedFrom.includes(this._state)) {
        throw this._invalidTransition(operation, to);
      }
      this._state = to;
    } catch (error) {
      this._reject('lifecycle', error);
    }
    this._recordOperation('lifecycle');
    return this;
  }

  _error(message, options) {
    return new AssetError(options.code, message, options);
  }

  _invalidTransition(operation, to) {
    return this._error(`Cannot ${operation} from ${this._state} to ${to}`, {
      code: ASSET_ERROR_CODES.INVALID_TRANSITION,
      phase: 'lifecycle',
      field: 'state',
      details: { from: this._state, to, operation }
    });
  }

  _assertNotDisposed(operation) {
    if (this._state === AssetManagerState.DISPOSED) {
      throw this._error(`Cannot ${operation} a disposed asset manager`, {
        code: ASSET_ERROR_CODES.MANAGER_DISPOSED,
        phase: operation,
        field: 'state',
        details: { state: AssetManagerState.DISPOSED }
      });
    }
  }

  _recordOperation(operation, context = {}) {
    this._operationSequence += 1;
    this._lastOperation = AssetDiagnostics.operation({
      sequence: this._operationSequence,
      operation,
      assetId: context.assetId ?? null,
      outcome: context.outcome ?? 'success',
      code: context.code ?? null,
      phase: context.phase ?? null,
      field: context.field ?? null
    });
    this._invalidateDiagnostics();
    return this._lastOperation;
  }

  _reject(operation, error, context = {}) {
    const assetId = context.assetId ?? error.details?.assetId ?? null;
    const phase = error.phase ?? operation;
    this._lastFailure = AssetDiagnostics.failure({
      code: error.code,
      message: error.message,
      phase,
      field: error.field ?? null,
      assetId
    });
    this._recordOperation(operation, {
      assetId,
      outcome: 'rejected',
      code: error.code,
      phase,
      field: error.field ?? null
    });
    throw error;
  }

  _invalidateDiagnostics() {
    this._diagnosticsCache = null;
  }
}
