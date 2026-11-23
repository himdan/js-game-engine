/**
 * @typedef {object} EngineConfiguration
 * @property {Element|string} canvas - Canvas element or CSS selector. Required; no default.
 * @property {number} width - Logical width. Default: 1280. Must be positive and finite.
 * @property {number} height - Logical height. Default: 720. Must be positive and finite.
 * @property {string} backgroundColor - Renderer background color. Default: "#000000".
 * @property {number} targetFPS - Target frame rate. Default: 60. Invalid values fall back to 60.
 * @property {{backend: string}} rendering - Renderer selection. Default: { backend: "canvas2d" }.
 * @property {boolean} debug - Verbose debug notices. Default: false. Invalid values fall back to false.
 * @property {boolean} autoStart - Start after initialization. Default: false.
 * @property {"suspend"|"continue"} backgroundBehavior - Visibility policy. Default: "suspend".
 */

/** @type {Readonly<EngineConfiguration>} */
export const DEFAULTS = Object.freeze({
  width: 1280,
  height: 720,
  backgroundColor: '#000000',
  targetFPS: 60,
  rendering: Object.freeze({ backend: 'canvas2d' }),
  debug: false,
  autoStart: false,
  backgroundBehavior: 'suspend'
});

export const SUPPORTED_BACKENDS = Object.freeze(['canvas2d']);
export const BACKGROUND_BEHAVIORS = Object.freeze(['suspend', 'continue']);
