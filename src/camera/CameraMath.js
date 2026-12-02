import { CAMERA_ERROR_CODES, CameraError } from '../errors/CameraError.js';

function finite(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function failure(code, message, operation, field, details) {
  return new CameraError(code, message, {
    phase: operation,
    field,
    details: { ...details }
  });
}

function withCameraId(details, camera) {
  return camera?._id === undefined ? { ...details } : { ...details, cameraId: camera._id };
}

export function validatePosition(x, y, operation = 'setPosition', details = {}) {
  if (!finite(x)) {
    throw failure(
      CAMERA_ERROR_CODES.INVALID_POSITION,
      'Position x must be a finite number',
      operation,
      'x',
      details
    );
  }
  if (!finite(y)) {
    throw failure(
      CAMERA_ERROR_CODES.INVALID_POSITION,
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
      CAMERA_ERROR_CODES.INVALID_ROTATION,
      'Rotation must be a finite number of radians',
      operation,
      'rotation',
      details
    );
  }
}

export function validateZoom(zoom, operation = 'setZoom', details = {}) {
  if (!finite(zoom) || zoom <= 0) {
    throw failure(
      CAMERA_ERROR_CODES.INVALID_ZOOM,
      'Zoom must be a finite number greater than zero',
      operation,
      'zoom',
      details
    );
  }
}

export function validateViewport(width, height, operation = 'setViewport', details = {}) {
  if (!finite(width) || width <= 0) {
    throw failure(
      CAMERA_ERROR_CODES.INVALID_VIEWPORT,
      'Viewport width must be a finite number greater than zero',
      operation,
      'width',
      details
    );
  }
  if (!finite(height) || height <= 0) {
    throw failure(
      CAMERA_ERROR_CODES.INVALID_VIEWPORT,
      'Viewport height must be a finite number greater than zero',
      operation,
      'height',
      details
    );
  }
}

export function validateBounds(bounds, operation = 'setBounds', details = {}) {
  if (bounds === null) {
    return null;
  }
  if (bounds === undefined || typeof bounds !== 'object') {
    throw failure(
      CAMERA_ERROR_CODES.INVALID_BOUNDS,
      'Bounds must be a finite rectangle or null',
      operation,
      'minX',
      details
    );
  }
  if (!finite(bounds.minX)) {
    throw failure(
      CAMERA_ERROR_CODES.INVALID_BOUNDS,
      'Bounds minX must be a finite number',
      operation,
      'minX',
      details
    );
  }
  if (!finite(bounds.minY)) {
    throw failure(
      CAMERA_ERROR_CODES.INVALID_BOUNDS,
      'Bounds minY must be a finite number',
      operation,
      'minY',
      details
    );
  }
  if (!finite(bounds.maxX) || bounds.maxX <= bounds.minX) {
    throw failure(
      CAMERA_ERROR_CODES.INVALID_BOUNDS,
      'Bounds maxX must be finite and greater than minX',
      operation,
      'maxX',
      details
    );
  }
  if (!finite(bounds.maxY) || bounds.maxY <= bounds.minY) {
    throw failure(
      CAMERA_ERROR_CODES.INVALID_BOUNDS,
      'Bounds maxY must be finite and greater than minY',
      operation,
      'maxY',
      details
    );
  }
  return Object.freeze({
    minX: bounds.minX,
    minY: bounds.minY,
    maxX: bounds.maxX,
    maxY: bounds.maxY
  });
}

export function validatePoint(point, operation = 'projection', details = {}) {
  if (point === null || typeof point !== 'object') {
    throw failure(
      CAMERA_ERROR_CODES.INVALID_POINT,
      'Point x must be a finite number',
      operation,
      'x',
      details
    );
  }
  if (!finite(point.x)) {
    throw failure(
      CAMERA_ERROR_CODES.INVALID_POINT,
      'Point x must be a finite number',
      operation,
      'x',
      details
    );
  }
  if (!finite(point.y)) {
    throw failure(
      CAMERA_ERROR_CODES.INVALID_POINT,
      'Point y must be a finite number',
      operation,
      'y',
      details
    );
  }
}

export function pointSnapshot(x, y) {
  return Object.freeze({ x, y });
}

export function stateSnapshot(camera) {
  return Object.freeze({
    position: pointSnapshot(camera._position.x, camera._position.y),
    rotation: camera._rotation,
    zoom: camera._zoom,
    viewport: Object.freeze({
      width: camera._viewport.width,
      height: camera._viewport.height
    }),
    bounds:
      camera._bounds === null
        ? null
        : Object.freeze({
            minX: camera._bounds.minX,
            minY: camera._bounds.minY,
            maxX: camera._bounds.maxX,
            maxY: camera._bounds.maxY
          })
  });
}

function validateCameraFrame(camera, operation, details) {
  const frameDetails = withCameraId(details, camera);
  validatePosition(camera._position.x, camera._position.y, operation, frameDetails);
  validateRotation(camera._rotation, operation, frameDetails);
  validateZoom(camera._zoom, operation, frameDetails);
  validateViewport(camera._viewport.width, camera._viewport.height, operation, frameDetails);
}

export function worldToScreen(point, camera, operation = 'worldToScreen', details = {}) {
  validatePoint(point, operation, withCameraId(details, camera));
  validateCameraFrame(camera, operation, details);

  const theta = -camera._rotation;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const dx = point.x - camera._position.x;
  const dy = point.y - camera._position.y;
  const offsetX = dx * cos - dy * sin;
  const offsetY = dx * sin + dy * cos;

  return pointSnapshot(
    camera._viewport.width / 2 + camera._zoom * offsetX,
    camera._viewport.height / 2 + camera._zoom * offsetY
  );
}

export function screenToWorld(point, camera, operation = 'screenToWorld', details = {}) {
  validatePoint(point, operation, withCameraId(details, camera));
  validateCameraFrame(camera, operation, details);

  const theta = camera._rotation;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const offsetX = (point.x - camera._viewport.width / 2) / camera._zoom;
  const offsetY = (point.y - camera._viewport.height / 2) / camera._zoom;

  return pointSnapshot(
    camera._position.x + offsetX * cos - offsetY * sin,
    camera._position.y + offsetX * sin + offsetY * cos
  );
}

function clamp(value, low, high) {
  return Math.min(Math.max(value, low), high);
}

export function clampPosition(
  position,
  viewport,
  zoom,
  bounds,
  operation = 'bounds',
  details = {}
) {
  validatePosition(position.x, position.y, operation, details);
  validateViewport(viewport.width, viewport.height, operation, details);
  validateZoom(zoom, operation, details);
  const validBounds = validateBounds(bounds, operation, details);
  if (validBounds === null) {
    return pointSnapshot(position.x, position.y);
  }

  const visibleWidth = viewport.width / zoom;
  const visibleHeight = viewport.height / zoom;
  const boundsWidth = validBounds.maxX - validBounds.minX;
  const boundsHeight = validBounds.maxY - validBounds.minY;

  const x =
    visibleWidth <= boundsWidth
      ? clamp(position.x, validBounds.minX + visibleWidth / 2, validBounds.maxX - visibleWidth / 2)
      : (validBounds.minX + validBounds.maxX) / 2;
  const y =
    visibleHeight <= boundsHeight
      ? clamp(position.y, validBounds.minY + visibleHeight / 2, validBounds.maxY - visibleHeight / 2)
      : (validBounds.minY + validBounds.maxY) / 2;

  return pointSnapshot(x, y);
}
