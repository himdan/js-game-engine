export class FakeRenderingSurface {
  constructor() {
    this.width = 0;
    this.height = 0;
    this.disposed = false;
    const fillRectCalls = [];
    this.context = {
      fillStyle: null,
      fillRect: (x, y, width, height) => {
        fillRectCalls.push({ x, y, width, height, color: this.context.fillStyle });
      }
    };
    this.fillRectCalls = fillRectCalls;
  }

  getContext(type) {
    if (type !== '2d') return null;
    return this.context;
  }
}
