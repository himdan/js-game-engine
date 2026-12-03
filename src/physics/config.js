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

export const BODY_DEFAULTS = Object.freeze({
  bodyType: BodyType.KINEMATIC,
  mass: 1,
  restitution: 0
});
