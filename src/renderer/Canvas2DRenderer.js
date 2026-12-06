import { EngineError, ERROR_CODES } from '../errors/EngineError.js';
import { RENDER_ERROR_CODES, RenderError } from '../errors/RenderError.js';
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
    if (!Number.isFinite(width) || width <= 0) {
      throw new RenderError(
        RENDER_ERROR_CODES.INVALID_RESIZE_VALUE,
        'width must be a finite number greater than zero',
        { phase: 'resize', field: 'width', details: { width } }
      );
    }
    if (!Number.isFinite(height) || height <= 0) {
      throw new RenderError(
        RENDER_ERROR_CODES.INVALID_RESIZE_VALUE,
        'height must be a finite number greater than zero',
        { phase: 'resize', field: 'height', details: { height } }
      );
    }
    if (!this.surface) return;
    this.surface.width = width;
    this.surface.height = height;
  }

  beginFrame(backgroundColor) {
    if (!this.context || !this.surface) return;
    this.context.save();
    this.context.setTransform(1, 0, 0, 1, 0, 0);
    this.context.globalAlpha = 1;
    this.context.fillStyle = backgroundColor;
    this.context.fillRect(0, 0, this.surface.width, this.surface.height);
    this.context.restore();
  }

  _withTransform(command, draw) {
    const ctx = this.context;
    if (!ctx) return;
    const opacity = command.opacity ?? 1;
    const rotation = command.rotation ?? 0;
    ctx.save();
    ctx.globalAlpha = opacity;
    if (rotation !== 0) {
      ctx.translate(command.x, command.y);
      ctx.rotate(rotation);
      ctx.translate(-command.x, -command.y);
    }
    try {
      draw(ctx);
    } finally {
      ctx.restore();
    }
  }

  drawRectangle(command) {
    this._withTransform(command, (ctx) => {
      if (command.fill !== null) {
        ctx.fillStyle = command.fill;
        ctx.fillRect(command.x, command.y, command.width, command.height);
      }
      if (command.stroke !== null) {
        ctx.strokeStyle = command.stroke;
        ctx.lineWidth = command.lineWidth;
        ctx.strokeRect(command.x, command.y, command.width, command.height);
      }
    });
  }

  drawCircle(command) {
    this._withTransform(command, (ctx) => {
      ctx.beginPath();
      ctx.arc(command.x, command.y, command.radius, 0, Math.PI * 2);
      if (command.fill !== null) {
        ctx.fillStyle = command.fill;
        ctx.fill();
      }
      if (command.stroke !== null) {
        ctx.strokeStyle = command.stroke;
        ctx.lineWidth = command.lineWidth;
        ctx.stroke();
      }
    });
  }

  _resolveImage(command) {
    const source = command.source;
    return source && typeof source === 'object' ? (source.image ?? source.element ?? source.bitmap ?? source) : source;
  }

  drawImage(command) {
    this._withTransform(command, (ctx) => {
      const image = this._resolveImage(command);
      try {
        ctx.drawImage(image, command.x, command.y, command.width, command.height);
      } catch (error) {
        throw new RenderError(RENDER_ERROR_CODES.BACKEND_FAILURE, 'Failed to draw image', {
          phase: 'render',
          details: { message: error?.message ?? String(error) }
        });
      }
    });
  }

  drawSprite(command) {
    this._withTransform(command, (ctx) => {
      const image = this._resolveImage(command);
      try {
        ctx.drawImage(
          image,
          command.frameX,
          command.frameY,
          command.frameWidth,
          command.frameHeight,
          command.x,
          command.y,
          command.width,
          command.height
        );
      } catch (error) {
        throw new RenderError(RENDER_ERROR_CODES.BACKEND_FAILURE, 'Failed to draw sprite', {
          phase: 'render',
          details: { message: error?.message ?? String(error) }
        });
      }
    });
  }

  drawText(command) {
    this._withTransform(command, (ctx) => {
      ctx.font = command.font;
      ctx.fillStyle = command.color;
      ctx.textAlign = command.align;
      ctx.textBaseline = command.baseline;
      if (command.maxWidth == null) {
        ctx.fillText(command.text, command.x, command.y);
      } else {
        ctx.fillText(command.text, command.x, command.y, command.maxWidth);
      }
    });
  }

  endFrame() {}

  dispose() {
    this.context = null;
    this.surface = null;
  }
}
