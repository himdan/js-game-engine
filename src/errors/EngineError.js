export const ERROR_CODES = Object.freeze({
  INVALID_CONFIG: 'INVALID_CONFIG',
  INITIALIZATION_FAILED: 'INITIALIZATION_FAILED',
  INVALID_TRANSITION: 'INVALID_TRANSITION',
  RUNTIME_FAILURE: 'RUNTIME_FAILURE',
  DISPOSED: 'DISPOSED'
});

export class EngineError extends Error {
  constructor(code, message, options = {}) {
    super(message);
    this.name = 'EngineError';
    this.code = code;
    this.phase = options.phase ?? 'unknown';
    if (options.details !== undefined) {
      this.details = options.details;
    }
  }
}
