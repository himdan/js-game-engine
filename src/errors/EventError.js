import { EngineError } from './EngineError.js';

export const EVENT_ERROR_CODES = Object.freeze({
  INVALID_EVENT: 'INVALID_EVENT',
  INVALID_EVENT_NAME: 'INVALID_EVENT_NAME',
  INVALID_PAYLOAD: 'INVALID_PAYLOAD',
  QUEUE_FULL: 'QUEUE_FULL',
  INVALID_TARGET: 'INVALID_TARGET',
  INVALID_STATE: 'INVALID_STATE',
  MANAGER_DISPOSED: 'MANAGER_DISPOSED',
  FOREIGN_MANAGER: 'FOREIGN_MANAGER'
});

export class EventError extends EngineError {
  constructor(code, message, options = {}) {
    super(code, message, options);
    this.name = 'EventError';
    Object.defineProperty(this, 'field', {
      value: options.field ?? null,
      enumerable: true,
      configurable: false,
      writable: false
    });
    const details = options.details ?? null;
    Object.defineProperty(this, 'details', {
      value: details && typeof details === 'object' ? Object.freeze({ ...details }) : details,
      enumerable: true,
      configurable: false,
      writable: false
    });
  }
}
