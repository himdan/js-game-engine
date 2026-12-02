import { TransformError, TRANSFORM_ERROR_CODES } from '../errors/TransformError.js';

function finite(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function failure(code, message, operation, field, details) {
  return new TransformError(code, message, {
    phase: operation,
    field,
    details: { ...details }
  });
}

export function validatePosition(x, y, operation = 'setPosition', details = {}) {
  if (!finite(x)) {
    throw failure(
      TRANSFORM_ERROR_CODES.INVALID_POSITION,
      'Position x must be a finite number',
      operation,
      'x',
      details
    );
  }
  if (!finite(y)) {
    throw failure(
      TRANSFORM_ERROR_CODES.INVALID_POSITION,
      'Position y must be a finite number',
      operation,
      'y',
      details
    );
  }
}

export function validateRotation(radians, operation = 'setRotation', details = {}) {
  if (!finite(radians)) {
    throw failure(
      TRANSFORM_ERROR_CODES.INVALID_ROTATION,
      'Rotation must be a finite number of radians',
      operation,
      'rotation',
      details
    );
  }
}

export function validateScale(value, operation = 'setScale', details = {}) {
  if (!finite(value) || value === 0) {
    throw failure(
      TRANSFORM_ERROR_CODES.INVALID_SCALE,
      'Scale must be a finite non-zero uniform scalar',
      operation,
      'scale',
      details
    );
  }
}

export function localSnapshot(local) {
  return Object.freeze({
    position: Object.freeze({ x: local.position.x, y: local.position.y }),
    rotation: local.rotation,
    scale: local.scale
  });
}

export function rotate(vector, radians) {
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return {
    x: vector.x * cos - vector.y * sin,
    y: vector.x * sin + vector.y * cos
  };
}

/** Compose a child's local PRS values against an already resolved parent world snapshot. */
export function compose(parentWorld, local) {
  const scaled = { x: parentWorld.scale * local.position.x, y: parentWorld.scale * local.position.y };
  const rotated = rotate(scaled, parentWorld.rotation);
  return Object.freeze({
    position: Object.freeze({
      x: parentWorld.position.x + rotated.x,
      y: parentWorld.position.y + rotated.y
    }),
    rotation: parentWorld.rotation + local.rotation,
    scale: parentWorld.scale * local.scale
  });
}
