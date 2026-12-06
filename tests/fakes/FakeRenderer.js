export class FakeRenderer {
  constructor() {
    this.backend = 'fake';
    this.initializeCalls = [];
    this.resizeCalls = [];
    this.beginFrameCalls = [];
    this.endFrameCalls = 0;
    this.disposeCalls = 0;
    this.drawCalls = [];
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

  drawRectangle(command) {
    this.drawCalls.push({ type: 'rectangle', command });
  }

  drawCircle(command) {
    this.drawCalls.push({ type: 'circle', command });
  }

  drawImage(command) {
    this.drawCalls.push({ type: 'image', command });
  }

  drawText(command) {
    this.drawCalls.push({ type: 'text', command });
  }

  drawSprite(command) {
    this.drawCalls.push({ type: 'sprite', command });
  }

  endFrame() {
    this.endFrameCalls += 1;
  }

  dispose() {
    this.disposeCalls += 1;
  }
}
