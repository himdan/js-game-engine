/** Records public asset completion deliveries without importing or inspecting asset internals. */
export class FakeAssetSink {
  constructor() {
    this.results = [];
    this.failures = [];
  }

  recordResult(assetId, result) {
    this.results.push({ assetId, result });
    return this;
  }

  recordFailure(assetId, failure) {
    this.failures.push({ assetId, failure });
    return this;
  }

  get resultCount() {
    return this.results.length;
  }

  get failureCount() {
    return this.failures.length;
  }
}
