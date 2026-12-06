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

function baseCommand(kind, record, projection, extra = {}) {
  return Object.freeze({
    kind,
    order: record.order,
    x: projection.x,
    y: projection.y,
    opacity: record.opacity ?? 1,
    scaleX: record.scaleX ?? 1,
    scaleY: record.scaleY ?? 1,
    rotation: record.rotation ?? 0,
    ...extra
  });
}

export function buildDrawCommand(record, cameraState) {
  const isWorld = record.space === RenderSpace.WORLD;
  const projection = isWorld ? projectWorldPoint(record.x, record.y, cameraState) : { x: record.x, y: record.y, scale: 1 };
  const s = projection.scale;
  const sx = record.scaleX ?? 1;
  const sy = record.scaleY ?? 1;

  if (record.type === RenderableType.RECTANGLE) {
    return baseCommand('rectangle', record, projection, {
      width: record.width * s * sx,
      height: record.height * s * sy,
      fill: record.fill,
      stroke: record.stroke,
      lineWidth: record.lineWidth * (isWorld ? s : 1)
    });
  }
  if (record.type === RenderableType.CIRCLE) {
    return baseCommand('circle', record, projection, {
      radius: record.radius * s * Math.max(sx, sy),
      fill: record.fill,
      stroke: record.stroke,
      lineWidth: record.lineWidth * (isWorld ? s : 1)
    });
  }
  if (record.type === RenderableType.IMAGE) {
    return baseCommand('image', record, projection, {
      width: record.width * s * sx,
      height: record.height * s * sy,
      source: record.source
    });
  }
  if (record.type === RenderableType.SPRITE) {
    return baseCommand('sprite', record, projection, {
      width: record.width * s * sx,
      height: record.height * s * sy,
      source: record.source,
      frameX: record.frameX,
      frameY: record.frameY,
      frameWidth: record.frameWidth,
      frameHeight: record.frameHeight
    });
  }
  return baseCommand('text', record, projection, {
    text: record.text,
    font: record.font,
    color: record.color,
    align: record.align,
    baseline: record.baseline,
    maxWidth: record.maxWidth == null ? null : record.maxWidth * s * sx
  });
}
