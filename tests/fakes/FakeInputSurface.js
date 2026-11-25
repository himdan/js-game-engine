/** Logical dimensions and device bounds used for pointer/touch normalization tests. */
export class FakeInputSurface {
  constructor(options = {}) {
    this.width = options.width ?? options.logicalWidth ?? 800;
    this.height = options.height ?? options.logicalHeight ?? 600;
    this.logicalWidth = this.width;
    this.logicalHeight = this.height;
    this.bounds = options.bounds ?? {
      left: 0,
      top: 0,
      width: this.width,
      height: this.height
    };
    this.capabilities = new Set(options.capabilities ?? ['surface']);
    this._listeners = 0;
  }

  get listenerCount() {
    return this._listeners;
  }
}
