import { EngineError } from './EngineError.js';

export const ENTITY_ERROR_CODES = Object.freeze({
  INVALID_ENTITY: 'INVALID_ENTITY',
  INVALID_ACTIVE_VALUE: 'INVALID_ACTIVE_VALUE',
  INVALID_TARGET: 'INVALID_TARGET',
  UNKNOWN_ENTITY: 'UNKNOWN_ENTITY',
  ENTITY_RELEASED: 'ENTITY_RELEASED',
  ENTITY_DESTROYED: 'ENTITY_DESTROYED',
  FOREIGN_ENTITY: 'FOREIGN_ENTITY',
  INVALID_COMPONENT_NAME: 'INVALID_COMPONENT_NAME',
  INVALID_COMPONENT_DATA: 'INVALID_COMPONENT_DATA',
  UNKNOWN_COMPONENT: 'UNKNOWN_COMPONENT',
  INVALID_QUERY: 'INVALID_QUERY',
  REENTRANT_RELEASE: 'REENTRANT_RELEASE',
  MANAGER_DISPOSED: 'MANAGER_DISPOSED',
  INVALID_STATE: 'INVALID_STATE',
  INVALID_TRANSITION: 'INVALID_TRANSITION',
  RELEASE_FAILED: 'RELEASE_FAILED'
});

/** Entity-specific failure carrying the established EngineError shape plus a field. */
export class EntityError extends EngineError {
  constructor(code, message, options = {}) {
    super(code, message, options);
    this.name = 'EntityError';
    if (options.field !== undefined) {
      this.field = options.field;
    }
  }
}
