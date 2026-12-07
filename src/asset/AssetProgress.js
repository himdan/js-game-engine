import { AssetState } from './config.js';

export class AssetProgress {
  static snapshot(entries) {
    let queued = 0, inFlight = 0, loaded = 0, failed = 0;
    const items = [];
    for (const e of entries) {
      const state = e.state;
      if (state === AssetState.PENDING) queued += 1;
      if (state === AssetState.LOADING || e.inFlight) inFlight += 1;
      if (state === AssetState.LOADED) loaded += 1;
      if (state === AssetState.FAILED) failed += 1;
      items.push(Object.freeze({ key: e.key, kind: e.kind, state }));
    }
    return Object.freeze({
      queued,
      inFlight,
      loaded,
      failed,
      items: Object.freeze(items)
    });
  }
}
