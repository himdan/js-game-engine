import { EngineError } from './EngineError.js';

export const TRANSFORM_ERROR_CODES = Object.freeze({
  INVALID_ENTITY: 'INVALID_ENTITY',
  UNKNOWN_TRANSFORM: 'UNKNOWN_TRANSFORM',
  DUPLICATE_TRANSFORM: 'DUPLICATE_TRANSFORM',
  FOREIGN_TRANSFORM: 'FOREIGN_TRANSFORM',
  TRANSFORM_DESTROYED: 'TRANSFORM_DESTROYED',
  INVALID_POSITION: 'INVALID_POSITION',
  INVALID_ROTATION: 'INVALID_ROTATION',
  INVALID_SCALE: 'INVALID_SCALE',
  CYCLE_DETECTED: 'CYCLE_DETECTED',
  MANAGER_DISPOSED: 'MANAGER_DISPOSED',
  INVALID_TRANSITION: 'INVALID_TRANSITION'
});

/** Transform-specific failure carrying the established EngineError diagnostic shape. */
export class TransformError extends EngineError {
  constructor(code, message, options = {}) {
    super(code, message, options);
    this.name = 'TransformError';
    this.field = options.field ?? null;
  }
}
