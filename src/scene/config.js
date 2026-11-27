/** Canonical scene lifecycle vocabulary; no game-specific defaults live here. */
export const SceneState = Object.freeze({
  REGISTERED: 'REGISTERED',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  DISPOSED: 'DISPOSED'
});

export const ManagerState = Object.freeze({
  DETACHED: 'DETACHED',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  DISPOSED: 'DISPOSED'
});

/** Public notification names, in the order used by the lifecycle contracts. */
export const SCENE_NOTIFICATIONS = Object.freeze([
  'onEnter',
  'onExit',
  'onUpdate',
  'onRender',
  'onDispose'
]);
