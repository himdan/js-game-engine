import { ControlKind, controlKind, touchId } from './config.js';
import { toLogicalPosition } from './PointerSource.js';

/** Tracks independently identified touch contacts with begin, end and cancel phases. */
export class TouchSource {
  constructor(surface) {
    this._surface = surface;
    this._contacts = new Map();
  }

  handle(event) {
    if (
      event.kind === 'interrupt' &&
      (event.reason === 'blur' || event.reason === 'visibility')
    ) {
      this._contacts.clear();
      return;
    }
    if (controlKind(event.control) !== ControlKind.TOUCH) {
      return;
    }
    const id = touchId(event.control);
    if (event.kind === 'interrupt' && event.reason === 'touch-cancel') {
      const contact = this._contacts.get(id);
      if (contact) {
        contact.active = false;
        contact.phase = 'cancelled';
      }
      return;
    }

    const translated = toLogicalPosition(this._surface, event.position);
    const existing = this._contacts.get(id);
    if (event.kind === 'press') {
      this._contacts.set(id, {
        id,
        active: true,
        phase: 'began',
        position: { x: translated.x, y: translated.y }
      });
    } else if (event.kind === 'release') {
      if (existing) {
        existing.active = false;
        existing.phase = 'ended';
        existing.position = { x: translated.x, y: translated.y };
      }
    } else if (event.kind === 'move' && existing) {
      existing.position = { x: translated.x, y: translated.y };
    }
  }

  isHeld(control) {
    const contact = this._contacts.get(touchId(control));
    return Boolean(contact?.active);
  }

  get heldIdentities() {
    return [...this._contacts.entries()]
      .filter(([, contact]) => contact.active)
      .map(([id]) => `touch:${id}`);
  }

  snapshotContacts() {
    return [...this._contacts.values()].map((contact) => ({
      id: contact.id,
      active: contact.active,
      x: contact.position.x,
      y: contact.position.y
    }));
  }

  clear() {
    this._contacts.clear();
  }
}
