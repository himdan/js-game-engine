import { EngineError, ERROR_CODES } from '../errors/EngineError.js';

export const LifecycleState = Object.freeze({
  CREATED: 'CREATED',
  INITIALIZED: 'INITIALIZED',
  RUNNING: 'RUNNING',
  PAUSED: 'PAUSED',
  STOPPED: 'STOPPED',
  DISPOSED: 'DISPOSED'
});

const TRANSITIONS = Object.freeze({
  CREATED: Object.freeze([LifecycleState.INITIALIZED, LifecycleState.DISPOSED]),
  INITIALIZED: Object.freeze([LifecycleState.RUNNING, LifecycleState.DISPOSED]),
  RUNNING: Object.freeze([
    LifecycleState.PAUSED,
    LifecycleState.STOPPED,
    LifecycleState.DISPOSED
  ]),
  PAUSED: Object.freeze([
    LifecycleState.RUNNING,
    LifecycleState.STOPPED,
    LifecycleState.DISPOSED
  ]),
  STOPPED: Object.freeze([LifecycleState.DISPOSED]),
  DISPOSED: Object.freeze([])
});

export function canTransition(from, to) {
  return Boolean(TRANSITIONS[from]?.includes(to));
}

export function assertTransition(from, to, operation = 'operation') {
  if (!canTransition(from, to)) {
    throw new EngineError(
      ERROR_CODES.INVALID_TRANSITION,
      `Cannot ${operation} from ${from} to ${to}`,
      { phase: from, details: { from, to, operation } }
    );
  }
}
