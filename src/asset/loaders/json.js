import { ASSET_ERROR_CODES, AssetError } from '../../errors/AssetError.js';

export const jsonLoader = Object.freeze({
  kind: 'json',
  capabilities: Object.freeze(['text.read']),
  async load({ key, source, capabilities }) {
    const read = capabilities['text.read'];
    let text;
    try {
      text = await read({ key, source });
    } catch (cause) {
      throw new AssetError(ASSET_ERROR_CODES.LOAD_FAILED, `JSON load failed for '${key}'`, {
        phase: 'load', field: 'source', details: { key, reason: cause?.message ?? String(cause) }
      });
    }
    if (typeof text !== 'string') {
      throw new AssetError(ASSET_ERROR_CODES.PARSE_FAILED, `JSON capability must return a string for '${key}'`, {
        phase: 'load', field: 'source', details: { key }
      });
    }
    try {
      return JSON.parse(text);
    } catch (cause) {
      throw new AssetError(ASSET_ERROR_CODES.PARSE_FAILED, `JSON parse failed for '${key}'`, {
        phase: 'load', field: 'source', details: { key, reason: cause?.message ?? String(cause) }
      });
    }
  }
});
