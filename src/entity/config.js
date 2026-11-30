/** Canonical entity lifecycle vocabulary; no game-specific defaults live here. */
export const EntityState = Object.freeze({
  LIVE: 'LIVE',
  DESTROYED: 'DESTROYED'
});

export const EntityManagerState = Object.freeze({
  DETACHED: 'DETACHED',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  DISPOSED: 'DISPOSED'
});

/** Public component release reasons, in the order used by the lifecycle contracts. */
export const RELEASE_REASONS = Object.freeze({
  REPLACE: 'replace',
  REMOVE: 'remove',
  DESTROY: 'destroy',
  DISPOSE: 'dispose'
});
