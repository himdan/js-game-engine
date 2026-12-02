export const TransformState = Object.freeze({
  LIVE: 'LIVE',
  DESTROYED: 'DESTROYED'
});

export const TransformManagerState = Object.freeze({
  DETACHED: 'DETACHED',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  DISPOSED: 'DISPOSED'
});

export const DEFAULT_POSITION = Object.freeze({ x: 0, y: 0 });
export const DEFAULT_ROTATION = 0;
export const DEFAULT_SCALE = 1;
