export const RenderManagerState = Object.freeze({
  DETACHED: 'DETACHED',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  DISPOSED: 'DISPOSED'
});

export const RenderSpace = Object.freeze({
  WORLD: 'WORLD',
  SCREEN: 'SCREEN'
});

export const RenderableType = Object.freeze({
  RECTANGLE: 'RECTANGLE',
  CIRCLE: 'CIRCLE',
  IMAGE: 'IMAGE',
  TEXT: 'TEXT',
  SPRITE: 'SPRITE'
});

export const SHAPE_DEFAULTS = Object.freeze({
  fill: '#000000',
  stroke: null,
  lineWidth: 1
});

export const TEXT_DEFAULTS = Object.freeze({
  font: '10px sans-serif',
  color: '#000000',
  align: 'left',
  baseline: 'alphabetic',
  maxWidth: null
});

export const TEXT_ALIGNS = Object.freeze(['left', 'center', 'right', 'start', 'end']);
export const TEXT_BASELINES = Object.freeze([
  'top',
  'hanging',
  'middle',
  'alphabetic',
  'ideographic',
  'bottom'
]);

export const RENDERABLE_DEFAULTS = Object.freeze({
  opacity: 1,
  scaleX: 1,
  scaleY: 1,
  rotation: 0
});
