import { ASSET_ERROR_CODES, AssetError } from '../../errors/AssetError.js';

export const imageLoader = Object.freeze({
  kind: 'image',
  capabilities: Object.freeze(['image.decode']),
  async load({ key, source, capabilities }) {
    const decode = capabilities['image.decode'];
    try {
      return await decode({ key, source });
    } catch (cause) {
      throw new AssetError(ASSET_ERROR_CODES.LOAD_FAILED, `Image load failed for '${key}'`, {
        phase: 'load', field: 'source', details: { key, reason: cause?.message ?? String(cause) }
      });
    }
  }
});
