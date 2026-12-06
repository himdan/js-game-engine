import { EntityError, ENTITY_ERROR_CODES } from '../errors/EntityError.js';
import { EntityState } from './config.js';

function validIdentity(id) {
  return typeof id === 'string' && /^e[1-9]\d*$/.test(id);
}

function validName(name) {
  return typeof name === 'string' && name.trim().length > 0;
}

/** Opaque identity holder; the owning EntityManager is the only mutation authority. */
export class Entity {
  constructor(id, owner) {
    if (!validIdentity(id)) {
      throw new EntityError(
        ENTITY_ERROR_CODES.INVALID_ENTITY,
        'Entity identity must be a manager-assigned token',
        { phase: 'construct', field: 'target' }
      );
    }
    if (owner === null || typeof owner !== 'object') {
      throw new EntityError(
        ENTITY_ERROR_CODES.INVALID_ENTITY,
        'Entity requires an owning manager',
        { phase: 'construct', field: 'target' }
      );
    }
    this._id = id;
    this._owner = owner;
    this._state = EntityState.LIVE;
    this._active = true;
    this._components = new Map();
  }

  get id() {
    return this._id;
  }

  get state() {
    return this._state;
  }

  get active() {
    return this._active;
  }

  get componentNames() {
    return Object.freeze([...this._components.keys()]);
  }

  getComponent(name) {
    if (!validName(name)) {
      throw new EntityError(
        ENTITY_ERROR_CODES.INVALID_COMPONENT_NAME,
        'Component name must be a non-empty string',
        { phase: 'get', field: 'componentName' }
      );
    }
    const key = name.trim();
    if (!this._components.has(key)) {
      throw new EntityError(
        ENTITY_ERROR_CODES.UNKNOWN_COMPONENT,
        `Entity '${this._id}' has no component '${key}'`,
        { phase: 'get', field: key, details: { entityId: this._id } }
      );
    }
    return this._components.get(key);
  }

  _setState(state) {
    this._state = state;
    return this;
  }
}
