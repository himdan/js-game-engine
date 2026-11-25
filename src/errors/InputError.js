import { EngineError } from './EngineError.js';

export const INPUT_ERROR_CODES = Object.freeze({
  INVALID_BINDING: 'INVALID_BINDING',
  UNSUPPORTED_CONTROL: 'UNSUPPORTED_CONTROL',
  CONFLICTING_BINDING: 'CONFLICTING_BINDING',
  MISSING_KEYBOARD_CONTROL: 'MISSING_KEYBOARD_CONTROL',
  CAPABILITY_UNAVAILABLE: 'CAPABILITY_UNAVAILABLE',
  INVALID_TRANSITION: 'INVALID_TRANSITION',
  INPUT_DISPOSED: 'INPUT_DISPOSED'
});

/** Input-specific failure carrying the established EngineError shape plus a field. */
export class InputError extends EngineError {
  constructor(code, message, options = {}) {
    super(code, message, options);
    this.name = 'InputError';
    if (options.field !== undefined) {
      this.field = options.field;
    }
  }
}
