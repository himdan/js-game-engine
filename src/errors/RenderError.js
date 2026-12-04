import { EngineError } from './EngineError.js';

export const RENDER_ERROR_CODES = Object.freeze({
  INVALID_RENDERABLE: 'INVALID_RENDERABLE',
  INVALID_RENDERABLE_VALUE: 'INVALID_RENDERABLE_VALUE',
  INVALID_PATCH_FIELD: 'INVALID_PATCH_FIELD',
  INVALID_TARGET: 'INVALID_TARGET',
  UNKNOWN_RENDERABLE: 'UNKNOWN_RENDERABLE',
  RENDERABLE_RELEASED: 'RENDERABLE_RELEASED',
  RENDERABLE_DESTROYED: 'RENDERABLE_DESTROYED',
  FOREIGN_RENDERABLE: 'FOREIGN_RENDERABLE',
  DUPLICATE_RENDERABLE_NAME: 'DUPLICATE_RENDERABLE_NAME',
  INVALID_STATE: 'INVALID_STATE',
  MANAGER_DISPOSED: 'MANAGER_DISPOSED',
  INVALID_RESIZE_VALUE: 'INVALID_RESIZE_VALUE',
  BACKEND_FAILURE: 'BACKEND_FAILURE'
});

function freezeDetails(value) {
  if (value === null || typeof value !== 'object') {
    return value === undefined ? null : value;
  }
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      value[index] = freezeDetails(value[index]);
    }
    return Object.freeze(value);
  }
  for (const [key, nested] of Object.entries(value)) {
    value[key] = freezeDetails(nested);
  }
  return Object.freeze(value);
}

export class RenderError extends EngineError {
  constructor(code, message, options = {}) {
    super(code, message, options);
    this.name = 'RenderError';
    Object.defineProperty(this, 'field', {
      value: options.field ?? null,
      enumerable: true,
      configurable: false,
      writable: false
    });
    Object.defineProperty(this, 'details', {
      value: freezeDetails(options.details ?? null),
      enumerable: true,
      configurable: false,
      writable: false
    });
  }
}
