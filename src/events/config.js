export const EventManagerState = Object.freeze({
  DETACHED: 'DETACHED',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  DISPOSED: 'DISPOSED'
});

export const LIFECYCLE_EVENT_TYPES = Object.freeze({
  INIT: 'engine:init',
  START: 'engine:start',
  PAUSE: 'engine:pause',
  RESUME: 'engine:resume',
  STOP: 'engine:stop',
  DISPOSE: 'engine:dispose'
});

export const DEFAULT_EVENT_CAPACITY = 1024;
export const DEFAULT_EVENT_STAGE = 'event';
