import { PHYSICS_ERROR_CODES, PhysicsError } from '../errors/PhysicsError.js';
import { Collider, ownerOfCollider } from './Collider.js';
import { BODY_DEFAULTS, BodyType, ColliderState, DEFAULT_MASK } from './config.js';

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

function validateFiniteNumber(value, field, phase, code = PHYSICS_ERROR_CODES.INVALID_COLLIDER_VALUE) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw error(
      code,
      `Collider ${field} must be a finite number`,
      phase,
      field,
      { valueKind: valueKind(value) }
    );
  }
  return value;
}

function validateNonNegativeFiniteNumber(value, field, phase, code = PHYSICS_ERROR_CODES.INVALID_PHYSICS_VALUE) {
  const n = validateFiniteNumber(value, field, phase, code);
  if (n < 0) {
    throw error(code, `Collider ${field} must be a finite number greater than or equal to zero`, phase, field, { value });
  }
  return n;
}

function validateLayerOrMask(value, field, phase) {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) {
    throw error(
      PHYSICS_ERROR_CODES.INVALID_LAYER,
      `Collider ${field} must be a non-negative 32-bit integer`,
      phase,
      field,
      { valueKind: valueKind(value) }
    );
  }
  return value >>> 0;
}

function validateVector(value, fieldX, fieldY, phase, code = PHYSICS_ERROR_CODES.INVALID_PHYSICS_VALUE) {
  if (!isPlainObject(value)) {
    throw error(code, `Collider ${fieldX}/${fieldY} vector must be a plain object`, phase, fieldX, { valueKind: valueKind(value) });
  }
  for (const key of Object.keys(value)) {
    if (key !== 'x' && key !== 'y') {
      throw error(code, `Unknown vector property "${key}".`, phase, fieldX, { key });
    }
  }
  return {
    x: validateFiniteNumber(value.x ?? 0, fieldX, phase, code),
    y: validateFiniteNumber(value.y ?? 0, fieldY, phase, code)
  };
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

const EXTENDED_OPTION_KEYS = new Set([
  'x', 'y', 'velocityX', 'velocityY', 'enabled', 'bodyType', 'mass', 'restitution',
  'acceleration', 'accelerationX', 'accelerationY', 'gravityScale', 'friction',
  'layer', 'mask', 'trigger'
]);
const UNSUPPORTED_FEATURE_KEYS = new Set(['polygon', 'vertices', 'spatialPartitioning', 'broadPhase', 'ccd', 'continuousCollisionDetection']);

function rejectUnsupported(keys, phase, field = 'options') {
  for (const key of keys) {
    if (UNSUPPORTED_FEATURE_KEYS.has(key)) {
      throw error(
        PHYSICS_ERROR_CODES.UNSUPPORTED_FEATURE,
        `Unsupported physics feature "${key}"`,
        phase,
        field,
        { key }
      );
    }
  }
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
  rejectUnsupported(Object.keys(properties), phase, 'properties');
  const allowed = new Set([
    'bodyType', 'mass', 'restitution', 'acceleration', 'accelerationX', 'accelerationY',
    'gravityScale', 'friction', 'layer', 'mask', 'trigger'
  ]);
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
  if (properties.acceleration !== undefined) {
    const a = validateVector(properties.acceleration, 'accelerationX', 'accelerationY', phase);
    out.accelerationX = a.x; out.accelerationY = a.y;
  }
  if (properties.accelerationX !== undefined) out.accelerationX = validateFiniteNumber(properties.accelerationX, 'accelerationX', phase, PHYSICS_ERROR_CODES.INVALID_PHYSICS_VALUE);
  if (properties.accelerationY !== undefined) out.accelerationY = validateFiniteNumber(properties.accelerationY, 'accelerationY', phase, PHYSICS_ERROR_CODES.INVALID_PHYSICS_VALUE);
  if (properties.gravityScale !== undefined) out.gravityScale = validateFiniteNumber(properties.gravityScale, 'gravityScale', phase, PHYSICS_ERROR_CODES.INVALID_PHYSICS_VALUE);
  if (properties.friction !== undefined) out.friction = validateNonNegativeFiniteNumber(properties.friction, 'friction', phase, PHYSICS_ERROR_CODES.INVALID_PHYSICS_VALUE);
  if (properties.layer !== undefined) out.layer = validateLayerOrMask(properties.layer, 'layer', phase);
  if (properties.mask !== undefined) out.mask = validateLayerOrMask(properties.mask, 'mask', phase);
  if (properties.trigger !== undefined) {
    if (typeof properties.trigger !== 'boolean') {
      throw error(PHYSICS_ERROR_CODES.INVALID_PHYSICS_VALUE, 'Collider trigger must be a boolean', phase, 'trigger', { valueKind: valueKind(properties.trigger) });
    }
    out.trigger = properties.trigger;
  }
  return out;
}

export function validateOptions(options = {}, phase = 'register') {
  if (options === undefined) {
    return {
      x: 0, y: 0, velocityX: 0, velocityY: 0, enabled: true,
      bodyType: BODY_DEFAULTS.bodyType, mass: BODY_DEFAULTS.mass, restitution: BODY_DEFAULTS.restitution,
      accelerationX: BODY_DEFAULTS.accelerationX, accelerationY: BODY_DEFAULTS.accelerationY,
      gravityScale: BODY_DEFAULTS.gravityScale, friction: BODY_DEFAULTS.friction,
      layer: BODY_DEFAULTS.layer, mask: BODY_DEFAULTS.mask, trigger: BODY_DEFAULTS.trigger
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
  rejectUnsupported(Object.keys(options), phase, 'options');
  for (const key of Object.keys(options)) {
    if (!EXTENDED_OPTION_KEYS.has(key)) {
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
  const ext = validateBodyProperties({
    ...(options.acceleration !== undefined ? { acceleration: options.acceleration } : {}),
    ...(options.accelerationX !== undefined ? { accelerationX: options.accelerationX } : {}),
    ...(options.accelerationY !== undefined ? { accelerationY: options.accelerationY } : {}),
    ...(options.gravityScale !== undefined ? { gravityScale: options.gravityScale } : {}),
    ...(options.friction !== undefined ? { friction: options.friction } : {}),
    ...(options.layer !== undefined ? { layer: options.layer } : {}),
    ...(options.mask !== undefined ? { mask: options.mask } : {}),
    ...(options.trigger !== undefined ? { trigger: options.trigger } : {})
  }, phase);
  return {
    x, y, velocityX, velocityY, enabled,
    bodyType: options.bodyType !== undefined ? validateBodyType(options.bodyType, phase) : BODY_DEFAULTS.bodyType,
    mass: options.mass !== undefined ? validateMass(options.mass, phase) : BODY_DEFAULTS.mass,
    restitution: options.restitution !== undefined ? validateRestitution(options.restitution, phase) : BODY_DEFAULTS.restitution,
    accelerationX: ext.accelerationX ?? BODY_DEFAULTS.accelerationX,
    accelerationY: ext.accelerationY ?? BODY_DEFAULTS.accelerationY,
    gravityScale: ext.gravityScale ?? BODY_DEFAULTS.gravityScale,
    friction: ext.friction ?? BODY_DEFAULTS.friction,
    layer: ext.layer ?? BODY_DEFAULTS.layer,
    mask: ext.mask ?? BODY_DEFAULTS.mask,
    trigger: ext.trigger ?? BODY_DEFAULTS.trigger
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

export function validateGravity(gravity, phase = 'setGravity') {
  const g = validateVector(gravity, 'gravityX', 'gravityY', phase, PHYSICS_ERROR_CODES.INVALID_PHYSICS_VALUE);
  return Object.freeze({ x: g.x, y: g.y });
}

export function validatePoint(value, field, phase = 'queryPoint') {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw error(
      PHYSICS_ERROR_CODES.INVALID_PHYSICS_VALUE,
      `Point ${field} must be a finite number`,
      phase,
      field,
      { valueKind: valueKind(value) }
    );
  }
  return value;
}

export function colliderSnapshot(record) {
  const snapshot = {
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
  };
  Object.defineProperties(snapshot, {
    accelerationX: { value: record.accelerationX, enumerable: false, writable: false, configurable: false },
    accelerationY: { value: record.accelerationY, enumerable: false, writable: false, configurable: false },
    gravityScale: { value: record.gravityScale, enumerable: false, writable: false, configurable: false },
    friction: { value: record.friction, enumerable: false, writable: false, configurable: false },
    layer: { value: record.layer, enumerable: false, writable: false, configurable: false },
    mask: { value: record.mask, enumerable: false, writable: false, configurable: false },
    trigger: { value: record.trigger, enumerable: false, writable: false, configurable: false }
  });
  return Object.freeze(snapshot);
}
