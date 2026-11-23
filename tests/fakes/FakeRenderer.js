export class FakeRenderer {
  constructor() {
    this.backend = 'fake';
    this.initializeCalls = [];
    this.resizeCalls = [];
    this.beginFrameCalls = [];
    this.endFrameCalls = 0;
    this.disposeCalls = 0;
  }

  async initialize(surface, config) {
    this.initializeCalls.push({ surface, config });
  }

  resize(width, height) {
    this.resizeCalls.push({ width, height });
  }

  beginFrame(backgroundColor) {
    this.beginFrameCalls.push(backgroundColor);
  }

  endFrame() {
    this.endFrameCalls += 1;
  }

  dispose() {
    this.disposeCalls += 1;
  }
}
