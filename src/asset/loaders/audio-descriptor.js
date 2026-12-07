import { ASSET_ERROR_CODES, AssetError } from '../../errors/AssetError.js';

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export const audioDescriptorLoader = Object.freeze({
  kind: 'audio-descriptor',
  capabilities: Object.freeze(['audio.resolve']),
  async load({ key, source, capabilities }) {
    if (!isPlainObject(source) || typeof source.src !== 'string' || source.src.trim().length === 0) {
      throw new AssetError(ASSET_ERROR_CODES.LOAD_FAILED, `Audio descriptor source invalid for '${key}'`, {
        phase: 'load', field: 'source', details: { key }
      });
    }
    const resolve = capabilities['audio.resolve'];
    try {
      const resolved = await resolve({ key, source });
      return Object.freeze({ ...source, resource: resolved });
    } catch (cause) {
      if (cause instanceof AssetError) throw cause;
      throw new AssetError(ASSET_ERROR_CODES.LOAD_FAILED, `Audio descriptor load failed for '${key}'`, {
        phase: 'load', field: 'source', details: { key, reason: cause?.message ?? String(cause) }
      });
    }
  }
});
