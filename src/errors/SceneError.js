import { EngineError } from './EngineError.js';

export const SCENE_ERROR_CODES = Object.freeze({
  INVALID_SCENE_NAME: 'INVALID_SCENE_NAME',
  DUPLICATE_SCENE_NAME: 'DUPLICATE_SCENE_NAME',
  UNKNOWN_SCENE: 'UNKNOWN_SCENE',
  SCENE_DISPOSED: 'SCENE_DISPOSED',
  MANAGER_DISPOSED: 'MANAGER_DISPOSED',
  SCENE_PAUSED: 'SCENE_PAUSED',
  INVALID_TRANSITION: 'INVALID_TRANSITION',
  REENTRANT_NOTIFICATION: 'REENTRANT_NOTIFICATION',
  NOTIFICATION_FAILED: 'NOTIFICATION_FAILED',
  INVALID_TIMING: 'INVALID_TIMING'
});

/** Scene-specific failure carrying the established EngineError shape plus a field. */
export class SceneError extends EngineError {
  constructor(code, message, options = {}) {
    super(code, message, options);
    this.name = 'SceneError';
    if (options.field !== undefined) {
      this.field = options.field;
    }
  }
}
