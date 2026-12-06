export class FakeRenderingSurface {
  constructor() {
    this.width = 0;
    this.height = 0;
    this.disposed = false;
    const fillRectCalls = [];
    const strokeRectCalls = [];
    const textCalls = [];
    const imageCalls = [];
    const arcCalls = [];
    const stateStack = [];
    this.context = {
      fillStyle: null,
      strokeStyle: null,
      lineWidth: 1,
      font: "",
      textAlign: "start",
      textBaseline: "alphabetic",
      globalAlpha: 1,
      fillRect: (x, y, width, height) => {
        fillRectCalls.push({ x, y, width, height, color: this.context.fillStyle, globalAlpha: this.context.globalAlpha });
      },
      strokeRect: (x, y, width, height) => {
        strokeRectCalls.push({ x, y, width, height, color: this.context.strokeStyle, lineWidth: this.context.lineWidth, globalAlpha: this.context.globalAlpha });
      },
      beginPath() {},
      arc: (x, y, radius) => { arcCalls.push({ x, y, radius, globalAlpha: this.context.globalAlpha }); },
      fill() {},
      stroke() {},
      fillText: (text, x, y, maxWidth) => { textCalls.push({ text, x, y, maxWidth, color: this.context.fillStyle, font: this.context.font, globalAlpha: this.context.globalAlpha }); },
      drawImage: (...args) => { imageCalls.push({ args, globalAlpha: this.context.globalAlpha }); },
      save: () => { stateStack.push({ globalAlpha: this.context.globalAlpha }); },
      restore: () => { const s = stateStack.pop(); if (s) this.context.globalAlpha = s.globalAlpha; },
      translate() {},
      rotate() {},
      setTransform() {}
    };
    this.fillRectCalls = fillRectCalls;
    this.strokeRectCalls = strokeRectCalls;
    this.textCalls = textCalls;
    this.imageCalls = imageCalls;
    this.arcCalls = arcCalls;
  }

  getContext(type) {
    if (type !== '2d') return null;
    return this.context;
  }
}
