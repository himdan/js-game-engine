import { PHYSICS_ERROR_CODES, PhysicsError } from '../errors/PhysicsError.js';
import { Collider, ownerOfCollider } from './Collider.js';
import { BODY_DEFAULTS, BodyType, ColliderState } from './config.js';

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function valueKind(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (value instanceof Map) return 'map';
  if (value instanceof Set) return 'set';
  if (isPlainObject(value)) return 'object';
  return typeof value;
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function error(code, message, phase, field, details = null) {
  return new PhysicsError(code, message, { phase, field, details });
}

export function validateName(name, phase = 'register') {
  if (!isNonEmptyString(name)) {
    throw error(
      PHYSICS_ERROR_CODES.INVALID_NAME,
      'Collider name must be a non-empty string',
      phase,
      'name',
      { valueKind: valueKind(name) }
    );
  }
  return name.trim();
}

export function validateOwner(owner, phase = 'register') {
  const empty =
    owner === undefined ||
    owner === null ||
    (typeof owner === 'string' && owner.trim().length === 0) ||
    (Array.isArray(owner) && owner.length === 0) ||
    (owner instanceof Map && owner.size === 0) ||
    (owner instanceof Set && owner.size === 0) ||
    (isPlainObject(owner) && Object.keys(owner).length === 0);
  if (empty) {
    throw error(
      PHYSICS_ERROR_CODES.INVALID_OWNER,
      'Collider owner must be a present, non-empty reference',
      phase,
      'owner',
      { valueKind: valueKind(owner) }
    );
  }
  return owner;
}

function finitePositiveNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function validateShape(shape, phase = 'register') {
  if (!isPlainObject(shape) || !isNonEmptyString(shape.type)) {
    throw error(
      PHYSICS_ERROR_CODES.INVALID_SHAPE,
      'Collider shape must be a supported rectangle or circle descriptor',
      phase,
      'shape',
      { valueKind: valueKind(shape) }
    );
  }
  if (shape.type === 'rectangle') {
    if (!finitePositiveNumber(shape.width) || !finitePositiveNumber(shape.height)) {
      throw error(
        PHYSICS_ERROR_CODES.INVALID_SHAPE,
        'Rectangle width and height must be finite numbers greater than zero',
        phase,
        'shape',
        { type: 'rectangle' }
      );
    }
    return Object.freeze({ type: 'rectangle', width: shape.width, height: shape.height });
  }
  if (shape.type === 'circle') {
    if (!finitePositiveNumber(shape.radius)) {
      throw error(
        PHYSICS_ERROR_CODES.INVALID_SHAPE,
        'Circle radius must be a finite number greater than zero',
        phase,
        'shape',
        { type: 'circle' }
      );
    }
    return Object.freeze({ type: 'circle', radius: shape.radius });
  }
  throw error(
    PHYSICS_ERROR_CODES.INVALID_SHAPE,
    `Unsupported collider shape type '${String(shape.type)}'`,
    phase,
    'shape',
    { type: shape.type }
  );
}

function validateFiniteNumber(value, field, phase) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw error(
      PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE,
      `Collider ${field} must be a finite number`,
      phase,
      field,
      { valueKind: valueKind(value) }
    );
  }
  return value;
}

function validateBodyType(bodyType, phase) {
  if (typeof bodyType !== 'string' || !Object.prototype.hasOwnProperty.call(BodyType, bodyType)) {
    throw error(
      PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE,
      'Body type must be one of BodyType.STATIC, BodyType.KINEMATIC, or BodyType.DYNAMIC.',
      phase,
      'bodyType',
      { receivedKind: valueKind(bodyType), allowed: Object.values(BodyType) }
    );
  }
  return BodyType[bodyType];
}

function validateMass(mass, phase) {
  const value = validateFiniteNumber(mass, 'mass', phase);
  if (value <= 0) {
    throw error(
      PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE,
      'Mass must be a finite number greater than 0.',
      phase,
      'mass',
      { received: mass }
    );
  }
  return value;
}

function validateRestitution(restitution, phase) {
  const value = validateFiniteNumber(restitution, 'restitution', phase);
  if (value < 0 || value > 1) {
    throw error(
      PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE,
      'Restitution must be a finite number between 0 and 1 inclusive.',
      phase,
      'restitution',
      { received: restitution }
    );
  }
  return value;
}

export function validateBodyProperties(properties, phase = 'setBody') {
  if (!isPlainObject(properties)) {
    throw error(
      PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE,
      'Body properties must be a plain object.',
      phase,
      'properties',
      { receivedKind: valueKind(properties) }
    );
  }
  const allowed = new Set(['bodyType', 'mass', 'restitution']);
  for (const key of Object.keys(properties)) {
    if (!allowed.has(key)) {
      throw error(
        PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE,
        `Unknown body property "${key}".`,
        phase,
        'properties',
        { key }
      );
    }
  }
  const out = {};
  if (properties.bodyType !== undefined) out.bodyType = validateBodyType(properties.bodyType, phase);
  if (properties.mass !== undefined) out.mass = validateMass(properties.mass, phase);
  if (properties.restitution !== undefined) out.restitution = validateRestitution(properties.restitution, phase);
  return out;
}

export function validateOptions(options = {}, phase = 'register') {
  if (options === undefined) {
    return {
      x: 0, y: 0, velocityX: 0, velocityY: 0, enabled: true,
      bodyType: BODY_DEFAULTS.bodyType, mass: BODY_DEFAULTS.mass, restitution: BODY_DEFAULTS.restitution
    };
  }
  if (!isPlainObject(options)) {
    throw error(
      PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE,
      'Collider options must be a plain object',
      phase,
      'options',
      { valueKind: valueKind(options) }
    );
  }
  const allowed = new Set(['x', 'y', 'velocityX', 'velocityY', 'enabled', 'bodyType', 'mass', 'restitution']);
  for (const key of Object.keys(options)) {
    if (!allowed.has(key)) {
      throw error(
        PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE,
        `Unknown collider option "${key}".`,
        phase,
        'options',
        { key }
      );
    }
  }
  const x = validateFiniteNumber(options.x ?? 0, 'x', phase);
  const y = validateFiniteNumber(options.y ?? 0, 'y', phase);
  const velocityX = validateFiniteNumber(options.velocityX ?? 0, 'velocityX', phase);
  const velocityY = validateFiniteNumber(options.velocityY ?? 0, 'velocityY', phase);
  const enabled = options.enabled ?? true;
  if (typeof enabled !== 'boolean') {
    throw error(
      PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE,
      'Collider enabled option must be a boolean',
      phase,
      'enabled',
      { valueKind: valueKind(enabled) }
    );
  }
  return {
    x, y, velocityX, velocityY, enabled,
    bodyType: options.bodyType !== undefined ? validateBodyType(options.bodyType, phase) : BODY_DEFAULTS.bodyType,
    mass: options.mass !== undefined ? validateMass(options.mass, phase) : BODY_DEFAULTS.mass,
    restitution: options.restitution !== undefined ? validateRestitution(options.restitution, phase) : BODY_DEFAULTS.restitution
  };
}

export function validateStep(delta, phase = 'step') {
  if (typeof delta !== 'number' || !Number.isFinite(delta) || delta <= 0) {
    throw error(
      PHYSICS_ERROR_CODES.INVALID_STEP,
      'Step delta must be a finite number greater than zero',
      phase,
      'delta',
      { valueKind: valueKind(delta) }
    );
  }
  return delta;
}

export function validateEnabled(enabled, phase = 'setEnabled') {
  if (typeof enabled !== 'boolean') {
    throw error(
      PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE,
      'Enabled must be a boolean',
      phase,
      'enabled',
      { valueKind: valueKind(enabled) }
    );
  }
  return enabled;
}

export function candidateColliderId(target) {
  if (target instanceof Collider) return target.id;
  if (Number.isInteger(target) && target > 0) return target;
  return null;
}

export function resolveTarget(target, manager, phase) {
  if (target instanceof Collider) {
    if (ownerOfCollider(target) !== manager) {
      throw error(
        PHYSICS_ERROR_CODES.FOREIGN_COLLIDER,
        `Collider '${target.id}' belongs to another manager`,
        phase,
        'target',
        { colliderId: target.id }
      );
    }
    return resolveIdentity(target.id, manager, phase);
  }
  if (Number.isInteger(target) && target > 0) {
    return resolveIdentity(target, manager, phase);
  }
  throw error(
    PHYSICS_ERROR_CODES.INVALID_TARGET,
    'Target must be an owned Collider handle or a positive integer identity',
    phase,
    'target',
    { targetKind: valueKind(target) }
  );
}

function resolveIdentity(colliderId, manager, phase) {
  const record = manager._registry.get(colliderId);
  if (record !== undefined) {
    return record;
  }
  const retired = manager._retired.get(colliderId);
  if (retired?.destroyed === true) {
    throw error(
      PHYSICS_ERROR_CODES.COLLIDER_DESTROYED,
      `Collider '${colliderId}' was destroyed by manager disposal`,
      phase,
      'target',
      { colliderId }
    );
  }
  if (retired?.released === true) {
    throw error(
      PHYSICS_ERROR_CODES.COLLIDER_RELEASED,
      `Collider '${colliderId}' has been released`,
      phase,
      'target',
      { colliderId }
    );
  }
  throw error(
    PHYSICS_ERROR_CODES.UNKNOWN_COLLIDER,
    `Unknown collider '${colliderId}'`,
    phase,
    'target',
    { colliderId }
  );
}

export function colliderSnapshot(record) {
  return Object.freeze({
    id: record.id,
    name: record.name,
    owner: record.owner,
    shape: record.shape,
    x: record.x,
    y: record.y,
    velocityX: record.velocityX,
    velocityY: record.velocityY,
    enabled: record.state === ColliderState.ENABLED,
    bodyType: record.bodyType,
    mass: record.mass,
    restitution: record.restitution
  });
}
