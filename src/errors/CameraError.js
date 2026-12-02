import { EngineError } from './EngineError.js';

export const CAMERA_ERROR_CODES = Object.freeze({
  INVALID_ENTITY: 'INVALID_ENTITY',
  UNKNOWN_CAMERA: 'UNKNOWN_CAMERA',
  DUPLICATE_CAMERA: 'DUPLICATE_CAMERA',
  FOREIGN_CAMERA: 'FOREIGN_CAMERA',
  CAMERA_DESTROYED: 'CAMERA_DESTROYED',
  INVALID_POSITION: 'INVALID_POSITION',
  INVALID_ROTATION: 'INVALID_ROTATION',
  INVALID_ZOOM: 'INVALID_ZOOM',
  INVALID_VIEWPORT: 'INVALID_VIEWPORT',
  INVALID_BOUNDS: 'INVALID_BOUNDS',
  INVALID_POINT: 'INVALID_POINT',
  NO_ACTIVE_CAMERA: 'NO_ACTIVE_CAMERA',
  MANAGER_DISPOSED: 'MANAGER_DISPOSED',
  INVALID_TRANSITION: 'INVALID_TRANSITION'
});

/** Camera-specific failure carrying the established EngineError diagnostic shape. */
export class CameraError extends EngineError {
  constructor(code, message, options = {}) {
    super(code, message, options);
    this.name = 'CameraError';
    Object.defineProperty(this, 'field', {
      value: options.field ?? null,
      enumerable: true,
      configurable: false,
      writable: false
    });
  }
}
