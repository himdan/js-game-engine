import { RenderableType } from './config.js';

export const RENDERABLE_HANDLE = Symbol('Renderable.handle');

export function snapshotRenderable(record, manager = null) {
  const base = {
    id: record.id,
    name: record.name,
    owner: record.owner,
    type: record.type,
    space: record.space,
    layer: record.layer,
    zIndex: record.zIndex,
    visible: record.visible,
    x: record.x,
    y: record.y
  };

  if (record.type === RenderableType.RECTANGLE) {
    base.width = record.width;
    base.height = record.height;
    base.fill = record.fill;
    base.stroke = record.stroke;
    base.lineWidth = record.lineWidth;
  } else if (record.type === RenderableType.CIRCLE) {
    base.radius = record.radius;
    base.fill = record.fill;
    base.stroke = record.stroke;
    base.lineWidth = record.lineWidth;
  } else if (record.type === RenderableType.IMAGE) {
    base.width = record.width;
    base.height = record.height;
    base.source = record.source;
  } else if (record.type === RenderableType.TEXT) {
    base.text = record.text;
    base.font = record.font;
    base.color = record.color;
    base.align = record.align;
    base.baseline = record.baseline;
    base.maxWidth = record.maxWidth;
  } else if (record.type === RenderableType.SPRITE) {
    base.width = record.width;
    base.height = record.height;
    base.source = record.source;
    base.frameX = record.frameX;
    base.frameY = record.frameY;
    base.frameWidth = record.frameWidth;
    base.frameHeight = record.frameHeight;
  }

  base.opacity = record.opacity;
  base.scaleX = record.scaleX;
  base.scaleY = record.scaleY;
  base.rotation = record.rotation;

  if (manager !== null) {
    Object.defineProperty(base, RENDERABLE_HANDLE, {
      value: Object.freeze({ manager, id: record.id }),
      enumerable: false,
      configurable: false,
      writable: false
    });
  }

  // freeze metadata shape; owner/source refs remain as-is
  return Object.freeze(base);
}
