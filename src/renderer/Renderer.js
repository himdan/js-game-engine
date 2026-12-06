import { EngineError, ERROR_CODES } from '../errors/EngineError.js';

export class Renderer {
  constructor(backend = 'unknown') {
    this.backend = backend;
  }

  async initialize(_surface, _config) {
    throw new EngineError(ERROR_CODES.INITIALIZATION_FAILED, 'Renderer is abstract', {
      phase: 'renderer'
    });
  }

  resize(_width, _height) {}

  beginFrame(_backgroundColor) {}

  drawRectangle(_command) {}

  drawCircle(_command) {}

  drawImage(_command) {}

  drawText(_command) {}

  drawSprite(_command) {}

  endFrame() {}

  dispose() {}
}
