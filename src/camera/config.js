export const CameraState = Object.freeze({
  LIVE: 'LIVE',
  DESTROYED: 'DESTROYED'
});

export const CameraManagerState = Object.freeze({
  DETACHED: 'DETACHED',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  DISPOSED: 'DISPOSED'
});

export const DEFAULT_POSITION = Object.freeze({ x: 0, y: 0 });
export const DEFAULT_ROTATION = 0;
export const DEFAULT_ZOOM = 1;
export const DEFAULT_VIEWPORT = Object.freeze({ width: 1, height: 1 });
export const DEFAULT_BOUNDS = null;
