import { EngineError } from './EngineError.js';

export const PHYSICS_ERROR_CODES = Object.freeze({
  INVALID_NAME: 'INVALID_NAME',
  INVALID_OWNER: 'INVALID_OWNER',
  INVALID_SHAPE: 'INVALID_SHAPE',
  DUPLICATE_COLLIDER: 'DUPLICATE_COLLIDER',
  INVALID_TARGET: 'INVALID_TARGET',
  UNKNOWN_COLLIDER: 'UNKNOWN_COLLIDER',
  FOREIGN_COLLIDER: 'FOREIGN_COLLIDER',
  COLLIDER_RELEASED: 'COLLIDER_RELEASED',
  COLLIDER_DESTROYED: 'COLLIDER_DESTROYED',
  INVALID_STEP: 'INVALID_STEP',
  INVALID_COLLIDER_VALUE: 'INVALID_COLLIDER_VALUE',
  MANAGER_DISPOSED: 'MANAGER_DISPOSED',
  INVALID_TRANSITION: 'INVALID_TRANSITION',
  INVALID_BODY: 'INVALID_BODY',
  INVALID_DELTA: 'INVALID_DELTA',
  INVALID_PHYSICS_VALUE: 'INVALID_PHYSICS_VALUE',
  INVALID_LAYER: 'INVALID_LAYER',
  UNKNOWN_BODY: 'UNKNOWN_BODY',
  BODY_DESTROYED: 'BODY_DESTROYED',
  FOREIGN_BODY: 'FOREIGN_BODY',
  INVALID_STATE: 'INVALID_STATE',
  UNSUPPORTED_FEATURE: 'UNSUPPORTED_FEATURE'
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

/** Physics-specific failure carrying the established EngineError diagnostic shape. */
export class PhysicsError extends EngineError {
  constructor(code, message, options = {}) {
    super(code, message, options);
    this.name = 'PhysicsError';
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
