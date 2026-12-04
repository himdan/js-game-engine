import { RenderableType, RenderSpace } from './config.js';

function rotateNeg(pointX, pointY, rotation) {
  const cos = Math.cos(-rotation);
  const sin = Math.sin(-rotation);
  return {
    x: pointX * cos - pointY * sin,
    y: pointX * sin + pointY * cos
  };
}

export function projectWorldPoint(x, y, cameraState) {
  if (!cameraState) {
    return { x, y, scale: 1 };
  }
  const { position, rotation, zoom, viewport } = cameraState;
  const dx = x - position.x;
  const dy = y - position.y;
  const offset = rotateNeg(dx, dy, rotation);
  return {
    x: viewport.width / 2 + zoom * offset.x,
    y: viewport.height / 2 + zoom * offset.y,
    scale: zoom
  };
}

export function compareRenderables(a, b) {
  if (a.layer !== b.layer) return a.layer - b.layer;
  if (a.zIndex !== b.zIndex) return a.zIndex - b.zIndex;
  return a.order - b.order;
}

export function isDrawable(record) {
  return record.visible === true;
}

export function buildDrawCommand(record, cameraState) {
  const isWorld = record.space === RenderSpace.WORLD;
  const projection = isWorld ? projectWorldPoint(record.x, record.y, cameraState) : { x: record.x, y: record.y, scale: 1 };
  const s = projection.scale;

  if (record.type === RenderableType.RECTANGLE) {
    return Object.freeze({
      kind: 'rectangle',
      order: record.order,
      x: projection.x,
      y: projection.y,
      width: record.width * s,
      height: record.height * s,
      fill: record.fill,
      stroke: record.stroke,
      lineWidth: record.lineWidth * (isWorld ? s : 1)
    });
  }
  if (record.type === RenderableType.CIRCLE) {
    return Object.freeze({
      kind: 'circle',
      order: record.order,
      x: projection.x,
      y: projection.y,
      radius: record.radius * s,
      fill: record.fill,
      stroke: record.stroke,
      lineWidth: record.lineWidth * (isWorld ? s : 1)
    });
  }
  if (record.type === RenderableType.IMAGE) {
    return Object.freeze({
      kind: 'image',
      order: record.order,
      x: projection.x,
      y: projection.y,
      width: record.width * s,
      height: record.height * s,
      source: record.source
    });
  }
  return Object.freeze({
    kind: 'text',
    order: record.order,
    x: projection.x,
    y: projection.y,
    text: record.text,
    font: record.font,
    color: record.color,
    align: record.align,
    baseline: record.baseline,
    maxWidth: record.maxWidth == null ? null : record.maxWidth * s
  });
}
