import { EngineError, ERROR_CODES } from '../errors/EngineError.js';
import {
  BACKGROUND_BEHAVIORS,
  DEFAULTS,
  SUPPORTED_BACKENDS
} from './defaults.js';

const KNOWN_KEYS = new Set(Object.keys(DEFAULTS).concat('canvas'));
const KNOWN_RENDERING_KEYS = new Set(['backend']);

function invalid(field, message, supplied) {
  throw new EngineError(
    ERROR_CODES.INVALID_CONFIG,
    `Invalid configuration field ${field}: ${message}`,
    { phase: 'configuration', details: { field, supplied } }
  );
}

function isPositiveFinite(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isValidSurface(value) {
  if (typeof value === 'string') {
    return value.trim().length > 0;
  }
  return Boolean(value) && typeof value === 'object' && typeof value.getContext === 'function';
}

function emitFallback(diagnostics, logger, field, supplied, fallback) {
  const notice = Object.freeze({
    code: 'CONFIG_FALLBACK',
    field,
    supplied,
    fallback
  });
  diagnostics.push(notice);
  logger.debug(notice);
}

export function normalizeConfig(input, logger = console) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    invalid('config', 'configuration must be an object', input);
  }

  for (const key of Object.keys(input)) {
    if (!KNOWN_KEYS.has(key)) {
      invalid(key, 'unknown top-level key', input[key]);
    }
  }

  const diagnostics = [];
  const has = (key) => Object.prototype.hasOwnProperty.call(input, key);

  if (!has('canvas') || !isValidSurface(input.canvas)) {
    invalid('canvas', 'a canvas element or non-empty selector is required', input.canvas);
  }

  const width = has('width') ? input.width : DEFAULTS.width;
  if (!isPositiveFinite(width)) {
    invalid('width', 'must be a positive finite number', width);
  }

  const height = has('height') ? input.height : DEFAULTS.height;
  if (!isPositiveFinite(height)) {
    invalid('height', 'must be a positive finite number', height);
  }

  const backgroundColor = has('backgroundColor')
    ? input.backgroundColor
    : DEFAULTS.backgroundColor;
  if (typeof backgroundColor !== 'string' || backgroundColor.trim().length === 0) {
    invalid('backgroundColor', 'must be a non-empty string', backgroundColor);
  }

  const targetFPS = has('targetFPS') ? input.targetFPS : DEFAULTS.targetFPS;
  if (!isPositiveFinite(targetFPS)) {
    emitFallback(diagnostics, logger, 'targetFPS', targetFPS, DEFAULTS.targetFPS);
  }

  const rendering = has('rendering') ? input.rendering : DEFAULTS.rendering;
  if (!rendering || typeof rendering !== 'object' || Array.isArray(rendering)) {
    invalid('rendering', 'must be an object', rendering);
  }
  for (const key of Object.keys(rendering)) {
    if (!KNOWN_RENDERING_KEYS.has(key)) {
      invalid(`rendering.${key}`, 'unknown rendering key', rendering[key]);
    }
  }
  const backend = Object.prototype.hasOwnProperty.call(rendering, 'backend')
    ? rendering.backend
    : DEFAULTS.rendering.backend;
  if (!SUPPORTED_BACKENDS.includes(backend)) {
    invalid('rendering.backend', 'unsupported backend', backend);
  }

  const debug = has('debug') ? input.debug : DEFAULTS.debug;
  if (typeof debug !== 'boolean') {
    emitFallback(diagnostics, logger, 'debug', debug, DEFAULTS.debug);
  }

  const autoStart = has('autoStart') ? input.autoStart : DEFAULTS.autoStart;
  if (typeof autoStart !== 'boolean') {
    invalid('autoStart', 'must be a boolean', autoStart);
  }

  const backgroundBehavior = has('backgroundBehavior')
    ? input.backgroundBehavior
    : DEFAULTS.backgroundBehavior;
  if (!BACKGROUND_BEHAVIORS.includes(backgroundBehavior)) {
    invalid('backgroundBehavior', 'must be "suspend" or "continue"', backgroundBehavior);
  }

  const normalized = Object.freeze({
    canvas: input.canvas,
    width,
    height,
    backgroundColor,
    targetFPS: isPositiveFinite(targetFPS) ? targetFPS : DEFAULTS.targetFPS,
    rendering: Object.freeze({ backend }),
    debug: typeof debug === 'boolean' ? debug : DEFAULTS.debug,
    autoStart,
    backgroundBehavior
  });

  return { config: normalized, diagnostics };
}
