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
    this.context = {
      fillStyle: null,
      strokeStyle: null,
      lineWidth: 1,
      font: "",
      textAlign: "start",
      textBaseline: "alphabetic",
      fillRect: (x, y, width, height) => {
        fillRectCalls.push({ x, y, width, height, color: this.context.fillStyle });
      },
      strokeRect: (x, y, width, height) => {
        strokeRectCalls.push({ x, y, width, height, color: this.context.strokeStyle, lineWidth: this.context.lineWidth });
      },
      beginPath() {},
      arc: (x, y, radius) => { arcCalls.push({ x, y, radius }); },
      fill() {},
      stroke() {},
      fillText: (text, x, y, maxWidth) => { textCalls.push({ text, x, y, maxWidth, color: this.context.fillStyle, font: this.context.font }); },
      drawImage: (image, x, y, width, height) => { imageCalls.push({ image, x, y, width, height }); }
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
