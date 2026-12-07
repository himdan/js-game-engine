import { EngineError } from './EngineError.js';

export const ASSET_ERROR_CODES = Object.freeze({
  INVALID_NAME: 'INVALID_NAME',
  INVALID_SOURCE: 'INVALID_SOURCE',
  DUPLICATE_ASSET: 'DUPLICATE_ASSET',
  INVALID_TARGET: 'INVALID_TARGET',
  UNKNOWN_ASSET: 'UNKNOWN_ASSET',
  FOREIGN_ASSET: 'FOREIGN_ASSET',
  ASSET_RELEASED: 'ASSET_RELEASED',
  ASSET_DESTROYED: 'ASSET_DESTROYED',
  ALREADY_LOADING: 'ALREADY_LOADING',
  INVALID_FAILURE: 'INVALID_FAILURE',
  MANAGER_DISPOSED: 'MANAGER_DISPOSED',
  INVALID_TRANSITION: 'INVALID_TRANSITION',
  // 016 loader additions
  INVALID_KEY: 'INVALID_KEY',
  INVALID_ADAPTER: 'INVALID_ADAPTER',
  NO_LOADER: 'NO_LOADER',
  CAPABILITY_UNAVAILABLE: 'CAPABILITY_UNAVAILABLE',
  LOAD_FAILED: 'LOAD_FAILED',
  PARSE_FAILED: 'PARSE_FAILED',
  DEPENDENCY_CYCLE: 'DEPENDENCY_CYCLE',
  MISSING_DEPENDENCY: 'MISSING_DEPENDENCY',
  DUPLICATE_ADAPTER: 'DUPLICATE_ADAPTER',
  INVALID_STATE: 'INVALID_STATE',
  FOREIGN_MANAGER: 'FOREIGN_MANAGER'
});

function freezeDetails(value) {
  if (value === null || typeof value !== 'object') {
    return value === undefined ? null : value;
  }
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      value[index] = freezeDetails(value[index]);
    }
    return Object.freeze(value);
  }
  for (const [key, nested] of Object.entries(value)) {
    value[key] = freezeDetails(nested);
  }
  return Object.freeze(value);
}

/** Asset-specific failure carrying the established EngineError diagnostic shape. */
export class AssetError extends EngineError {
  constructor(code, message, options = {}) {
    super(code, message, options);
    this.name = 'AssetError';
    Object.defineProperty(this, 'field', {
      value: options.field ?? null,
      enumerable: true,
      configurable: false,
      writable: false
    });
    Object.defineProperty(this, 'details', {
      value: freezeDetails(options.details ?? null),
      enumerable: true,
      configurable: false,
      writable: false
    });
  }
}
