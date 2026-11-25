import { ControlKind, controlKind } from './config.js';

/** Translates raw pointer positions through surface bounds into logical coordinates. */
export function toLogicalPosition(surface, raw = {}) {
  const logicalWidth = surface?.logicalWidth ?? surface?.width ?? 0;
  const logicalHeight = surface?.logicalHeight ?? surface?.height ?? 0;
  const bounds = surface?.bounds ?? {
    left: 0,
    top: 0,
    width: logicalWidth,
    height: logicalHeight
  };
  const left = bounds.left ?? bounds.x ?? 0;
  const top = bounds.top ?? bounds.y ?? 0;
  const width = bounds.width || logicalWidth || 1;
  const height = bounds.height || logicalHeight || 1;
  const rawX = raw.x ?? 0;
  const rawY = raw.y ?? 0;

  return {
    x: ((rawX - left) * logicalWidth) / width,
    y: ((rawY - top) * logicalHeight) / height,
    inside:
      rawX >= left &&
      rawX <= left + width &&
      rawY >= top &&
      rawY <= top + height
  };
}

/** Tracks pointer position, inside flag and held buttons in logical coordinates. */
export class PointerSource {
  constructor(surface) {
    this._surface = surface;
    this._held = new Set();
    this._position = { x: 0, y: 0, inside: false };
  }

  handle(event) {
    if (event.kind === 'move') {
      this._position = toLogicalPosition(this._surface, event.position);
      return;
    }
    if (
      event.kind === 'interrupt' &&
      (event.reason === 'blur' || event.reason === 'visibility' || event.reason === 'pointer-exit')
    ) {
      if (event.reason === 'pointer-exit') {
        this._position = { ...this._position, inside: false };
      }
      this._held.clear();
      return;
    }
    if (controlKind(event.control) !== ControlKind.POINTER) {
      return;
    }
    if (event.kind === 'press') {
      this._held.add(event.control);
    } else if (event.kind === 'release') {
      this._held.delete(event.control);
    }
  }

  isHeld(control) {
    return this._held.has(control);
  }

  get heldIdentities() {
    return [...this._held];
  }

  get position() {
    return this._position;
  }

  clear() {
    this._held.clear();
    this._position = { x: 0, y: 0, inside: false };
  }
}
