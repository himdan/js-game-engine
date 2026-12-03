/** Supplies deterministic opaque sources and injected completion values by asset identity. */
export class FakeAssetSource {
  constructor(options = {}) {
    this.sources = options.sources ?? [];
    this.results = options.results ?? new Map();
    this.failures = options.failures ?? new Map();
    this.sourceReads = 0;
    this.resultReads = 0;
    this.failureReads = 0;
  }

  nextSource() {
    if (this.sources.length === 0) {
      this.sourceReads += 1;
      return { source: this.sourceReads };
    }
    const source = this.sources[this.sourceReads % this.sources.length];
    this.sourceReads += 1;
    return source;
  }

  resultFor(assetId) {
    this.resultReads += 1;
    return this.results.get(assetId) ?? { resultFor: assetId };
  }

  failureFor(assetId) {
    this.failureReads += 1;
    return this.failures.get(assetId) ?? {
      code: 'FAKE_FAILURE',
      message: `Failure for ${assetId}`
    };
  }
}
