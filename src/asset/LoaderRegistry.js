import { ASSET_ERROR_CODES, AssetError } from '../errors/AssetError.js';
import { LOADER_KINDS } from './config.js';

function isNonEmptyString(v) { return typeof v === 'string' && v.trim().length > 0; }

export class LoaderRegistry {
  constructor() {
    this._adapters = new Map();
  }

  register(kind, adapter) {
    if (!LOADER_KINDS.includes(kind)) {
      throw new AssetError(ASSET_ERROR_CODES.INVALID_ADAPTER, `Unknown loader kind '${String(kind)}'`, { phase: 'registerAdapter', field: 'kind', details: { kind } });
    }
    if (adapter === null || typeof adapter !== 'object' || typeof adapter.load !== 'function') {
      throw new AssetError(ASSET_ERROR_CODES.INVALID_ADAPTER, 'Adapter must be an object with a load function', { phase: 'registerAdapter', field: 'adapter', details: { kind } });
    }
    const caps = adapter.capabilities;
    if (!Array.isArray(caps) || caps.length === 0 || caps.some((c) => !isNonEmptyString(c))) {
      throw new AssetError(ASSET_ERROR_CODES.INVALID_ADAPTER, 'Adapter capabilities must be a non-empty string array', { phase: 'registerAdapter', field: 'capabilities', details: { kind } });
    }
    const normalized = Object.freeze({ kind, capabilities: Object.freeze(caps.map((c) => c.trim())), load: adapter.load });
    this._adapters.set(kind, normalized);
    return normalized;
  }

  get(kind) {
    return this._adapters.get(kind) ?? null;
  }

  kinds() {
    return Object.freeze([...this._adapters.keys()].sort());
  }
}
