import { EngineError, ERROR_CODES } from '../errors/EngineError.js';
import { Renderer } from './Renderer.js';

export class Canvas2DRenderer extends Renderer {
  constructor(documentObject = globalThis.document) {
    super('canvas2d');
    this._document = documentObject;
    this.surface = null;
    this.context = null;
  }

  async initialize(surface, config) {
    const element =
      typeof surface === 'string' && this._document?.querySelector
        ? this._document.querySelector(surface)
        : surface;

    if (!element || typeof element.getContext !== 'function') {
      throw new EngineError(
        ERROR_CODES.INITIALIZATION_FAILED,
        'Rendering surface does not provide a 2D context',
        { phase: 'renderer', details: { surface } }
      );
    }

    const context = element.getContext('2d');
    if (!context) {
      throw new EngineError(
        ERROR_CODES.INITIALIZATION_FAILED,
        'Canvas 2D context is unavailable',
        { phase: 'renderer' }
      );
    }

    this.surface = element;
    this.context = context;
  }

  resize(width, height) {
    if (!this.surface) return;
    this.surface.width = width;
    this.surface.height = height;
  }

  beginFrame(backgroundColor) {
    if (!this.context || !this.surface) return;
    this.context.fillStyle = backgroundColor;
    this.context.fillRect(0, 0, this.surface.width, this.surface.height);
  }

  endFrame() {}

  dispose() {
    this.context = null;
    this.surface = null;
  }
}
