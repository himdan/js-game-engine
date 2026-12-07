export const ColliderState = Object.freeze({
  ENABLED: 'ENABLED',
  DISABLED: 'DISABLED'
});

export const PhysicsManagerState = Object.freeze({
  DETACHED: 'DETACHED',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  DISPOSED: 'DISPOSED'
});

export const BodyType = Object.freeze({
  STATIC: 'STATIC',
  KINEMATIC: 'KINEMATIC',
  DYNAMIC: 'DYNAMIC'
});

export const DEFAULT_LAYER = 0;
export const DEFAULT_MASK = 0xffffffff;

export const BODY_DEFAULTS = Object.freeze({
  bodyType: BodyType.KINEMATIC,
  mass: 1,
  restitution: 0,
  accelerationX: 0,
  accelerationY: 0,
  gravityScale: 1,
  friction: 0,
  layer: DEFAULT_LAYER,
  mask: DEFAULT_MASK,
  trigger: false
});

export const DEFAULT_GRAVITY = Object.freeze({ x: 0, y: 0 });
