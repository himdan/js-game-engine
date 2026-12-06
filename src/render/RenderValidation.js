import { RENDER_ERROR_CODES, RenderError } from '../errors/RenderError.js';
import { RENDERABLE_HANDLE } from './Renderable.js';
import {
  RenderSpace,
  RenderableType,
  RENDERABLE_DEFAULTS,
  SHAPE_DEFAULTS,
  TEXT_ALIGNS,
  TEXT_BASELINES,
  TEXT_DEFAULTS
} from './config.js';

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function valueKind(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (value instanceof Map) return 'map';
  if (value instanceof Set) return 'set';
  if (isPlainObject(value)) return 'object';
  return typeof value;
}

function error(code, message, phase, field, details = null) {
  return new RenderError(code, message, { phase, field, details });
}

export function renderError(code, message, phase, field = null, details = null) {
  return error(code, message, phase, field, details);
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function isFinitePositive(value) {
  return isFiniteNumber(value) && value > 0;
}

function isFiniteInteger(value) {
  return Number.isInteger(value) && Number.isFinite(value);
}

function validateEnum(value, allowed, field, phase) {
  if (typeof value !== 'string' || !Object.prototype.hasOwnProperty.call(allowed, value)) {
    throw error(
      RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE,
      `${field} must be one of ${Object.keys(allowed).join(', ')}`,
      phase,
      field,
      { valueKind: valueKind(value), allowed: Object.keys(allowed) }
    );
  }
  return allowed[value];
}

function validateBoolean(value, field, phase) {
  if (typeof value !== 'boolean') {
    throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, `${field} must be a boolean`, phase, field, { valueKind: valueKind(value) });
  }
  return value;
}

function validateFinite(value, field, phase) {
  if (!isFiniteNumber(value)) {
    throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, `${field} must be a finite number`, phase, field, { valueKind: valueKind(value) });
  }
  return value;
}

function validatePositive(value, field, phase) {
  if (!isFinitePositive(value)) {
    throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, `${field} must be a finite number greater than zero`, phase, field, { valueKind: valueKind(value), value });
  }
  return value;
}

function validateInteger(value, field, phase) {
  if (!isFiniteInteger(value)) {
    throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, `${field} must be a finite integer`, phase, field, { valueKind: valueKind(value), value });
  }
  return value;
}

function validateTrimmedString(value, field, phase, { allowNull = false, allowEmpty = false } = {}) {
  if (allowNull && value === null) return null;
  if (typeof value !== 'string') {
    throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, `${field} must be a ${allowNull ? 'string or null' : 'string'}`, phase, field, { valueKind: valueKind(value) });
  }
  const trimmed = value.trim();
  if (!allowEmpty && trimmed.length === 0) {
    throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, `${field} must be a non-empty string`, phase, field, { valueKind: valueKind(value) });
  }
  return trimmed;
}

function validateOpacity(value, field, phase) {
  const num = validateFinite(value, field, phase);
  if (num < 0 || num > 1) {
    throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, `${field} must be a finite number between 0 and 1`, phase, field, { valueKind: valueKind(value), value });
  }
  return num;
}

function validateScale(value, field, phase) {
  return validatePositive(value, field, phase);
}

function validateRotation(value, field, phase) {
  return validateFinite(value, field, phase);
}

function validateFrameOrigin(value, field, phase) {
  const num = validateFinite(value, field, phase);
  if (num < 0) {
    throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, `${field} must be a finite number greater than or equal to zero`, phase, field, { valueKind: valueKind(value), value });
  }
  return num;
}

function validateCommonExtended(definition, phase) {
  return {
    opacity: definition.opacity === undefined ? RENDERABLE_DEFAULTS.opacity : validateOpacity(definition.opacity, 'opacity', phase),
    scaleX: definition.scaleX === undefined ? RENDERABLE_DEFAULTS.scaleX : validateScale(definition.scaleX, 'scaleX', phase),
    scaleY: definition.scaleY === undefined ? RENDERABLE_DEFAULTS.scaleY : validateScale(definition.scaleY, 'scaleY', phase),
    rotation: definition.rotation === undefined ? RENDERABLE_DEFAULTS.rotation : validateRotation(definition.rotation, 'rotation', phase)
  };
}

export function validateName(name, phase = 'register') {
  if (!isNonEmptyString(name)) {
    throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'name must be a non-empty string', phase, 'name', { valueKind: valueKind(name) });
  }
  return name.trim();
}

export function validateOwner(owner, phase = 'register') {
  const empty =
    owner === undefined ||
    owner === null ||
    (typeof owner === 'string' && owner.trim().length === 0) ||
    (Array.isArray(owner) && owner.length === 0) ||
    (owner instanceof Map && owner.size === 0) ||
    (owner instanceof Set && owner.size === 0) ||
    (isPlainObject(owner) && Object.keys(owner).length === 0);
  if (empty) {
    throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'owner must be a present, non-empty reference', phase, 'owner', { valueKind: valueKind(owner) });
  }
  return owner;
}

export function normalizeImageSource(source, phase = 'register') {
  if (isNonEmptyString(source)) return source.trim();
  if (Number.isInteger(source) && source > 0) return source;
  if (source !== null && typeof source === 'object') {
    // opaque Asset handle or other object reference; ownership resolved later
    return source;
  }
  throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'source must be an asset handle, positive integer asset id, or non-empty asset name', phase, 'source', { valueKind: valueKind(source) });
}

function validateShapeStyle(def, phase, out) {
  out.fill = def.fill === undefined ? SHAPE_DEFAULTS.fill : (def.fill === null ? null : validateTrimmedString(def.fill, 'fill', phase));
  out.stroke = def.stroke === undefined ? SHAPE_DEFAULTS.stroke : (def.stroke === null ? null : validateTrimmedString(def.stroke, 'stroke', phase));
  out.lineWidth = def.lineWidth === undefined ? SHAPE_DEFAULTS.lineWidth : validatePositive(def.lineWidth, 'lineWidth', phase);
  if (out.fill === null && out.stroke === null) {
    throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'At least one of fill or stroke must be non-null', phase, 'fill', { fill: null, stroke: null });
  }
}

function validateTextStyle(def, phase, out) {
  out.font = def.font === undefined ? TEXT_DEFAULTS.font : validateTrimmedString(def.font, 'font', phase);
  out.color = def.color === undefined ? TEXT_DEFAULTS.color : validateTrimmedString(def.color, 'color', phase);
  if (def.align === undefined) out.align = TEXT_DEFAULTS.align;
  else {
    if (typeof def.align !== 'string' || !TEXT_ALIGNS.includes(def.align)) {
      throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'align must be a valid text align value', phase, 'align', { value: def.align, allowed: TEXT_ALIGNS });
    }
    out.align = def.align;
  }
  if (def.baseline === undefined) out.baseline = TEXT_DEFAULTS.baseline;
  else {
    if (typeof def.baseline !== 'string' || !TEXT_BASELINES.includes(def.baseline)) {
      throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'baseline must be a valid text baseline value', phase, 'baseline', { value: def.baseline, allowed: TEXT_BASELINES });
    }
    out.baseline = def.baseline;
  }
  out.maxWidth = def.maxWidth === undefined ? TEXT_DEFAULTS.maxWidth : (def.maxWidth === null ? null : validatePositive(def.maxWidth, 'maxWidth', phase));
}

export function validateDefinition(definition, phase = 'register') {
  if (!isPlainObject(definition)) {
    throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE, 'Renderable definition must be a plain object', phase, 'definition', { valueKind: valueKind(definition) });
  }
  const allowedCommon = new Set(['name', 'owner', 'type', 'space', 'layer', 'zIndex', 'visible', 'x', 'y', 'opacity', 'scaleX', 'scaleY', 'rotation']);
  const type = validateEnum(definition.type, RenderableType, 'type', phase);
  const allowed = new Set(allowedCommon);
  if (type === RenderableType.RECTANGLE) ['width', 'height', 'fill', 'stroke', 'lineWidth'].forEach((k) => allowed.add(k));
  if (type === RenderableType.CIRCLE) ['radius', 'fill', 'stroke', 'lineWidth'].forEach((k) => allowed.add(k));
  if (type === RenderableType.IMAGE) ['width', 'height', 'source'].forEach((k) => allowed.add(k));
  if (type === RenderableType.TEXT) ['text', 'font', 'color', 'align', 'baseline', 'maxWidth'].forEach((k) => allowed.add(k));
  if (type === RenderableType.SPRITE) ['width', 'height', 'source', 'frameX', 'frameY', 'frameWidth', 'frameHeight'].forEach((k) => allowed.add(k));
  for (const key of Object.keys(definition)) {
    if (!allowed.has(key)) {
      throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE, `Unknown renderable field "${key}"`, phase, key, { key });
    }
  }

  const out = {
    name: definition.name === undefined ? null : validateName(definition.name, phase),
    owner: validateOwner(definition.owner, phase),
    type,
    space: definition.space === undefined ? RenderSpace.WORLD : validateEnum(definition.space, RenderSpace, 'space', phase),
    layer: definition.layer === undefined ? 0 : validateInteger(definition.layer, 'layer', phase),
    zIndex: definition.zIndex === undefined ? 0 : validateFinite(definition.zIndex, 'zIndex', phase),
    visible: definition.visible === undefined ? true : validateBoolean(definition.visible, 'visible', phase),
    x: validateFinite(definition.x, 'x', phase),
    y: validateFinite(definition.y, 'y', phase),
    ...validateCommonExtended(definition, phase)
  };

  if (type === RenderableType.RECTANGLE || type === RenderableType.IMAGE || type === RenderableType.SPRITE) {
    out.width = validatePositive(definition.width, 'width', phase);
    out.height = validatePositive(definition.height, 'height', phase);
  }
  if (type === RenderableType.CIRCLE) out.radius = validatePositive(definition.radius, 'radius', phase);
  if (type === RenderableType.TEXT) out.text = typeof definition.text === 'string' ? definition.text : (() => { throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'text must be a string', phase, 'text', { valueKind: valueKind(definition.text) }); })();
  if (type === RenderableType.IMAGE || type === RenderableType.SPRITE) out.source = normalizeImageSource(definition.source, phase);
  if (type === RenderableType.SPRITE) {
    out.frameX = validateFrameOrigin(definition.frameX, 'frameX', phase);
    out.frameY = validateFrameOrigin(definition.frameY, 'frameY', phase);
    out.frameWidth = validatePositive(definition.frameWidth, 'frameWidth', phase);
    out.frameHeight = validatePositive(definition.frameHeight, 'frameHeight', phase);
  }
  if (type === RenderableType.RECTANGLE || type === RenderableType.CIRCLE) validateShapeStyle(definition, phase, out);
  if (type === RenderableType.TEXT) validateTextStyle(definition, phase, out);
  return out;
}

export function validatePatch(patch, currentType, phase = 'update') {
  if (!isPlainObject(patch)) {
    throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE, 'Patch must be a plain object', phase, 'patch', { valueKind: valueKind(patch) });
  }
  const mutable = new Set(['space', 'layer', 'zIndex', 'visible', 'x', 'y', 'opacity', 'scaleX', 'scaleY', 'rotation']);
  if (currentType === RenderableType.RECTANGLE) ['width', 'height', 'fill', 'stroke', 'lineWidth'].forEach((k) => mutable.add(k));
  if (currentType === RenderableType.CIRCLE) ['radius', 'fill', 'stroke', 'lineWidth'].forEach((k) => mutable.add(k));
  if (currentType === RenderableType.IMAGE) ['width', 'height', 'source'].forEach((k) => mutable.add(k));
  if (currentType === RenderableType.TEXT) ['text', 'font', 'color', 'align', 'baseline', 'maxWidth'].forEach((k) => mutable.add(k));
  if (currentType === RenderableType.SPRITE) ['width', 'height', 'source', 'frameX', 'frameY', 'frameWidth', 'frameHeight'].forEach((k) => mutable.add(k));
  const immutable = new Set(['id', 'name', 'owner', 'type']);
  const out = {};
  const keys = Object.keys(patch);
  if (keys.length === 0) {
    throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE, 'Patch must include at least one field', phase, 'patch');
  }
  for (const key of keys) {
    if (immutable.has(key) || !mutable.has(key)) {
      throw error(RENDER_ERROR_CODES.INVALID_PATCH_FIELD, `Patch field "${key}" is unknown or immutable`, phase, key, { key });
    }
    const value = patch[key];
    if (value === null && !['fill', 'stroke', 'maxWidth'].includes(key)) {
      throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, `${key} cannot be null`, phase, key, { value: null });
    }
    switch (key) {
      case 'space': out.space = validateEnum(value, RenderSpace, 'space', phase); break;
      case 'layer': out.layer = validateInteger(value, 'layer', phase); break;
      case 'zIndex': out.zIndex = validateFinite(value, 'zIndex', phase); break;
      case 'visible': out.visible = validateBoolean(value, 'visible', phase); break;
      case 'x': out.x = validateFinite(value, 'x', phase); break;
      case 'y': out.y = validateFinite(value, 'y', phase); break;
      case 'width': out.width = validatePositive(value, 'width', phase); break;
      case 'height': out.height = validatePositive(value, 'height', phase); break;
      case 'radius': out.radius = validatePositive(value, 'radius', phase); break;
      case 'text': out.text = typeof value === 'string' ? value : (() => { throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'text must be a string', phase, 'text', { valueKind: valueKind(value) }); })(); break;
      case 'source': out.source = normalizeImageSource(value, phase); break;
      case 'fill': out.fill = value === null ? null : validateTrimmedString(value, 'fill', phase); break;
      case 'stroke': out.stroke = value === null ? null : validateTrimmedString(value, 'stroke', phase); break;
      case 'lineWidth': out.lineWidth = validatePositive(value, 'lineWidth', phase); break;
      case 'font': out.font = validateTrimmedString(value, 'font', phase); break;
      case 'color': out.color = validateTrimmedString(value, 'color', phase); break;
      case 'align':
        if (!TEXT_ALIGNS.includes(value)) throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'align must be a valid text align value', phase, 'align', { value, allowed: TEXT_ALIGNS });
        out.align = value; break;
      case 'baseline':
        if (!TEXT_BASELINES.includes(value)) throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'baseline must be a valid text baseline value', phase, 'baseline', { value, allowed: TEXT_BASELINES });
        out.baseline = value; break;
      case 'maxWidth': out.maxWidth = value === null ? null : validatePositive(value, 'maxWidth', phase); break;
      case 'opacity': out.opacity = validateOpacity(value, 'opacity', phase); break;
      case 'scaleX': out.scaleX = validateScale(value, 'scaleX', phase); break;
      case 'scaleY': out.scaleY = validateScale(value, 'scaleY', phase); break;
      case 'rotation': out.rotation = validateRotation(value, 'rotation', phase); break;
      case 'frameX': out.frameX = validateFrameOrigin(value, 'frameX', phase); break;
      case 'frameY': out.frameY = validateFrameOrigin(value, 'frameY', phase); break;
      case 'frameWidth': out.frameWidth = validatePositive(value, 'frameWidth', phase); break;
      case 'frameHeight': out.frameHeight = validatePositive(value, 'frameHeight', phase); break;
      default:
        throw error(RENDER_ERROR_CODES.INVALID_PATCH_FIELD, `Patch field "${key}" is unknown or immutable`, phase, key, { key });
    }
  }
  if (currentType === RenderableType.RECTANGLE || currentType === RenderableType.CIRCLE) {
    const nextFill = Object.prototype.hasOwnProperty.call(out, 'fill') ? out.fill : undefined;
    const nextStroke = Object.prototype.hasOwnProperty.call(out, 'stroke') ? out.stroke : undefined;
    if (nextFill === null && nextStroke === null) {
      throw error(RENDER_ERROR_CODES.INVALID_RENDERABLE_VALUE, 'At least one of fill or stroke must be non-null', phase, 'fill');
    }
  }
  return out;
}

export function validateResizeDimension(value, field, phase = 'resize') {
  if (!isFinitePositive(value)) {
    throw error(RENDER_ERROR_CODES.INVALID_RESIZE_VALUE, `${field} must be a finite number greater than zero`, phase, field, { value, valueKind: valueKind(value) });
  }
  return value;
}

export function renderableHandleToken(target) {
  if (target === null || typeof target !== 'object') return null;
  return target[RENDERABLE_HANDLE] ?? null;
}

export function candidateRenderableId(target) {
  if (Number.isInteger(target) && target > 0) return target;
  const token = renderableHandleToken(target);
  if (token !== null && Number.isInteger(token.id) && token.id > 0) return token.id;
  return null;
}
