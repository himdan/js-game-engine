import { EVENT_ERROR_CODES, EventError } from '../errors/EventError.js';
import { createDiagnosticsRecord, createEventRecord } from './Event.js';
import { EventQueue } from './EventQueue.js';
import { DEFAULT_EVENT_CAPACITY, DEFAULT_EVENT_STAGE, EventManagerState } from './config.js';

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function clonePayload(payload) {
  if (Array.isArray(payload)) {
    return payload.map(clonePayload);
  }
  if (!isPlainObject(payload)) {
    return payload;
  }
  const out = {};
  for (const key of Object.keys(payload)) {
    out[key] = clonePayload(payload[key]);
  }
  return out;
}

export class EventManager {
  constructor(options = {}) {
    const { capacity = DEFAULT_EVENT_CAPACITY, stage = DEFAULT_EVENT_STAGE } = options ?? {};
    if (!Number.isInteger(capacity) || capacity <= 0) {
      throw new EventError(EVENT_ERROR_CODES.INVALID_EVENT, 'capacity must be a positive integer', {
        phase: 'construct',
        field: 'capacity',
        details: { capacity }
      });
    }
    if (typeof stage !== 'string' || stage.trim().length === 0) {
      throw new EventError(EVENT_ERROR_CODES.INVALID_EVENT, 'stage must be a non-empty string', {
        phase: 'construct',
        field: 'stage',
        details: { stage }
      });
    }
    this._state = EventManagerState.DETACHED;
    this._stage = stage.trim();
    this._queue = new EventQueue(capacity);
    this._sequence = 0;
    this._opSequence = 0;
    this._lastOperation = null;
    this._lastFailure = null;
    this._diagnosticsCache = null;
  }

  get state() {
    return this._state;
  }

  get diagnostics() {
    if (this._diagnosticsCache === null) {
      this._diagnosticsCache = Object.freeze({
        state: this._state,
        size: this._queue.size,
        capacity: this._queue.capacity,
        publishedCount: this._queue.publishedCount,
        drainedCount: this._queue.drainedCount,
        lastOperation: this._lastOperation,
        lastFailure: this._lastFailure
      });
    }
    return this._diagnosticsCache;
  }

  attach() {
    this._assertNotDisposed('attach');
    if (this._state === EventManagerState.ACTIVE || this._state === EventManagerState.SUSPENDED) {
      return this;
    }
    this._state = EventManagerState.ACTIVE;
    this._recordOperation('attach', 'ok', 'attach', null, null);
    return this;
  }

  suspend() {
    this._assertNotDisposed('suspend');
    if (this._state === EventManagerState.SUSPENDED) {
      return this;
    }
    if (this._state !== EventManagerState.ACTIVE) {
      throw this._reject(EVENT_ERROR_CODES.INVALID_STATE, `Cannot suspend while ${this._state}`, 'suspend', 'state', { state: this._state });
    }
    this._state = EventManagerState.SUSPENDED;
    this._recordOperation('suspend', 'ok', 'suspend', null, null);
    return this;
  }

  resume() {
    this._assertNotDisposed('resume');
    if (this._state === EventManagerState.ACTIVE) {
      return this;
    }
    if (this._state !== EventManagerState.SUSPENDED) {
      throw this._reject(EVENT_ERROR_CODES.INVALID_STATE, `Cannot resume while ${this._state}`, 'resume', 'state', { state: this._state });
    }
    this._state = EventManagerState.ACTIVE;
    this._recordOperation('resume', 'ok', 'resume', null, null);
    return this;
  }

  dispose() {
    if (this._state === EventManagerState.DISPOSED) {
      return this;
    }
    this._state = EventManagerState.DISPOSED;
    this._recordOperation('dispose', 'ok', 'dispose', null, null);
    return this;
  }

  publish(type, payload) {
    this._assertMutable('publish');
    if (typeof type !== 'string' || type.trim().length === 0) {
      throw this._reject(EVENT_ERROR_CODES.INVALID_EVENT_NAME, 'Event type must be a non-empty string', 'publish', 'type', { type });
    }
    if (!isPlainObject(payload)) {
      throw this._reject(EVENT_ERROR_CODES.INVALID_PAYLOAD, 'Event payload must be an object', 'publish', 'payload', { payload });
    }
    if (this._queue.size >= this._queue.capacity) {
      throw this._reject(EVENT_ERROR_CODES.QUEUE_FULL, 'Event queue capacity exceeded', 'publish', 'capacity', { capacity: this._queue.capacity, size: this._queue.size });
    }
    const record = createEventRecord({
      sequence: ++this._sequence,
      type: type.trim(),
      payload: clonePayload(payload),
      stage: this._stage
    });
    this._queue.push(record);
    this._recordOperation('publish', 'ok', 'publish', null, null);
    return record;
  }

  snapshot() {
    if (this._state === EventManagerState.DISPOSED) {
      this._recordOperation('snapshot', 'ok', 'snapshot', null, null);
      return this._queue.snapshot();
    }
    this._recordOperation('snapshot', 'ok', 'snapshot', null, null);
    return this._queue.snapshot();
  }

  drain() {
    this._assertMutable('drain');
    const drained = this._queue.drain();
    this._recordOperation('drain', 'ok', 'drain', null, null);
    return drained;
  }

  clear() {
    this._assertMutable('clear');
    this._queue.clear();
    this._recordOperation('clear', 'ok', 'clear', null, null);
    return null;
  }

  _assertMutable(operation) {
    if (this._state === EventManagerState.DISPOSED) {
      throw this._reject(EVENT_ERROR_CODES.MANAGER_DISPOSED, `Cannot ${operation} a disposed EventManager`, operation, 'state', { state: this._state });
    }
  }

  _assertNotDisposed(operation) {
    if (this._state === EventManagerState.DISPOSED) {
      throw this._reject(EVENT_ERROR_CODES.MANAGER_DISPOSED, `Cannot ${operation} a disposed EventManager`, operation, 'state', { state: this._state });
    }
  }

  _recordOperation(operation, outcome, phase, code, field) {
    this._lastOperation = createDiagnosticsRecord({
      sequence: ++this._opSequence,
      operation,
      outcome,
      code,
      phase,
      field
    });
    if (outcome === 'rejected') {
      this._lastFailure = this._lastOperation;
    }
    this._diagnosticsCache = null;
  }

  _reject(code, message, phase, field, details) {
    this._recordOperation(phase, 'rejected', phase, code, field);
    throw new EventError(code, message, { phase, field, details });
  }
}
