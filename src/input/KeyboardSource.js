import { ControlKind, controlKind } from './config.js';

/** Tracks physical key identities and clears them silently on focus interruptions. */
export class KeyboardSource {
  constructor() {
    this._held = new Set();
  }

  handle(event) {
    if (
      event.kind === 'interrupt' &&
      (event.reason === 'blur' || event.reason === 'visibility')
    ) {
      this.clear();
      return;
    }
    if (controlKind(event.control) !== ControlKind.KEYBOARD) {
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

  clear() {
    this._held.clear();
  }
}
