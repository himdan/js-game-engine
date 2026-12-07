export const AssetState = Object.freeze({
  PENDING: 'PENDING',
  LOADING: 'LOADING',
  LOADED: 'LOADED',
  FAILED: 'FAILED'
});

export const AssetManagerState = Object.freeze({
  DETACHED: 'DETACHED',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  DISPOSED: 'DISPOSED'
});

export const LoaderKind = Object.freeze({
  IMAGE: 'image',
  AUDIO_DESCRIPTOR: 'audio-descriptor',
  JSON: 'json'
});

export const LOADER_KINDS = Object.freeze(Object.values(LoaderKind));

export const DEFAULT_CACHE_POLICY = Object.freeze({
  scope: 'manager',
  dedupeInFlight: true,
  dedupeLoaded: true
});
