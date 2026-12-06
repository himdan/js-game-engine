function isOpaqueReference(value) {
  return typeof value === 'function' || (typeof value === 'object' && value !== null && !Array.isArray(value));
}

function deepFreezePayload(value, seen = new WeakSet()) {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (seen.has(value)) {
    return value;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      value[i] = deepFreezePayload(value[i], seen);
    }
    return Object.freeze(value);
  }
  // Preserve opaque/foreign object identity (handles, class instances) while freezing own plain-data fields.
  const proto = Object.getPrototypeOf(value);
  const isPlain = proto === Object.prototype || proto === null;
  if (!isPlain) {
    return Object.freeze(value);
  }
  for (const key of Object.keys(value)) {
    value[key] = deepFreezePayload(value[key], seen);
  }
  return Object.freeze(value);
}

export function createEventRecord({ sequence, type, payload, stage }) {
  const frozenPayload = deepFreezePayload(payload);
  return Object.freeze({
    sequence,
    type,
    payload: frozenPayload,
    stage
  });
}

export function createDiagnosticsRecord({ sequence, operation, outcome, code = null, phase = null, field = null }) {
  return Object.freeze({
    sequence,
    operation,
    outcome,
    code,
    phase,
    field
  });
}
