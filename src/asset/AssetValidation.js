import { ASSET_ERROR_CODES, AssetError } from '../errors/AssetError.js';
import { Asset, ownerOfAsset } from './Asset.js';
import { AssetDiagnostics } from './AssetDiagnostics.js';

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function valueKind(value) {
  if (value === null) {
    return 'null';
  }
  if (Array.isArray(value)) {
    return 'array';
  }
  if (value instanceof Map) {
    return 'map';
  }
  if (value instanceof Set) {
    return 'set';
  }
  if (isPlainObject(value)) {
    return 'object';
  }
  return typeof value;
}

function error(code, message, phase, field, details = null) {
  return new AssetError(code, message, { phase, field, details });
}

export function validateName(name, phase = 'register') {
  if (!isNonEmptyString(name)) {
    throw error(ASSET_ERROR_CODES.INVALID_NAME, 'Asset name must be a non-empty string', phase, 'name', {
      valueKind: valueKind(name)
    });
  }
  return name.trim();
}

export function validateSource(source, phase = 'register') {
  const empty =
    source === undefined ||
    source === null ||
    (typeof source === 'string' && source.trim().length === 0) ||
    (Array.isArray(source) && source.length === 0) ||
    (source instanceof Map && source.size === 0) ||
    (source instanceof Set && source.size === 0) ||
    (isPlainObject(source) && Object.keys(source).length === 0);
  if (empty) {
    throw error(
      ASSET_ERROR_CODES.INVALID_SOURCE,
      'Asset source must be present and non-empty',
      phase,
      'source',
      { valueKind: valueKind(source) }
    );
  }
  return source;
}

export function candidateAssetId(target) {
  if (target instanceof Asset) {
    return target.id;
  }
  if (Number.isInteger(target) && target > 0) {
    return target;
  }
  return null;
}

export function resolveTarget(target, manager, phase) {
  if (target instanceof Asset) {
    if (ownerOfAsset(target) !== manager) {
      throw error(
        ASSET_ERROR_CODES.FOREIGN_ASSET,
        `Asset '${target.id}' belongs to another manager`,
        phase,
        'target',
        { assetId: target.id }
      );
    }
    return resolveIdentity(target.id, manager, phase);
  }

  if (Number.isInteger(target) && target > 0) {
    return resolveIdentity(target, manager, phase);
  }

  throw error(
    ASSET_ERROR_CODES.INVALID_TARGET,
    'Target must be an owned Asset handle or a positive integer identity',
    phase,
    'target',
    { targetKind: valueKind(target) }
  );
}

function resolveIdentity(assetId, manager, phase) {
  const record = manager._registry.get(assetId);
  if (record !== undefined) {
    return record;
  }
  const retired = manager._retired.get(assetId);
  if (retired?.destroyed === true) {
    throw error(
      ASSET_ERROR_CODES.ASSET_DESTROYED,
      `Asset '${assetId}' was destroyed by manager disposal`,
      phase,
      'target',
      { assetId }
    );
  }
  if (retired?.released === true) {
    throw error(
      ASSET_ERROR_CODES.ASSET_RELEASED,
      `Asset '${assetId}' has been released`,
      phase,
      'target',
      { assetId }
    );
  }
  throw error(ASSET_ERROR_CODES.UNKNOWN_ASSET, `Unknown asset '${assetId}'`, phase, 'target', {
    assetId
  });
}

export function validateSettleTarget(target, manager, phase) {
  if (target instanceof Asset) {
    if (ownerOfAsset(target) !== manager) {
      throw error(
        ASSET_ERROR_CODES.FOREIGN_ASSET,
        `Asset '${target.id}' belongs to another manager`,
        phase,
        'target',
        { assetId: target.id }
      );
    }
    return target.id;
  }
  if (Number.isInteger(target) && target > 0) {
    return target;
  }
  throw error(
    ASSET_ERROR_CODES.INVALID_TARGET,
    'Target must be an owned Asset handle or a positive integer identity',
    phase,
    'target',
    { targetKind: valueKind(target) }
  );
}

export function validateFailure(failure, phase = 'fail', context = {}) {
  let code;
  let message;
  let field = null;

  if (isNonEmptyString(failure)) {
    code = 'FAILURE';
    message = failure.trim();
  } else if (
    failure !== null &&
    typeof failure === 'object' &&
    !Array.isArray(failure) &&
    isNonEmptyString(failure.code) &&
    isNonEmptyString(failure.message)
  ) {
    code = failure.code;
    message = failure.message;
    if (failure.field !== undefined && failure.field !== null) {
      if (!isNonEmptyString(failure.field)) {
        throw error(
          ASSET_ERROR_CODES.INVALID_FAILURE,
          'Failure field must be a non-empty string or null',
          phase,
          'failure',
          { assetId: context.assetId ?? null }
        );
      }
      field = failure.field;
    }
  } else {
    throw error(
      ASSET_ERROR_CODES.INVALID_FAILURE,
      'Failure must be a non-empty string or failure-like object',
      phase,
      'failure',
      { assetId: context.assetId ?? null }
    );
  }

  return AssetDiagnostics.failure({
    code,
    message,
    phase,
    field,
    assetId: context.assetId ?? null
  });
}

export function stateSnapshot(record) {
  return Object.freeze({
    id: record.id,
    name: record.name,
    source: record.source,
    state: record.state,
    result: record.result,
    failure: record.failure
  });
}
