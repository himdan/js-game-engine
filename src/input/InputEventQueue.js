import { ControlKind, controlKind } from './config.js';

/**
 * Reused, ordered buffer for synthetic input events. Ordering uses the monotonic
 * `sequence` value with arrival order as the tiebreaker; timestamps are never read.
 */
export class InputEventQueue {
  constructor() {
    this._items = [];
    this._arrival = 0;
  }

  push(event) {
    this._items.push({ event, arrival: this._arrival++ });
  }

  get size() {
    return this._items.length;
  }

  clear() {
    this._items.length = 0;
  }

  drain() {
    const ordered = this._items
      .slice()
      .sort(
        (a, b) =>
          (a.event.sequence ?? 0) - (b.event.sequence ?? 0) || a.arrival - b.arrival
      )
      .map((item) => item.event);
    this._items.length = 0;
    return ordered;
  }

  /**
   * Derives press/release edge identities from an ordered event list. Auto-repeat for an
   * already-held control is ignored. Focus and visibility interruptions discard every
   * pending edge; pointer exit releases held buttons; touch cancel clears that contact.
   */
  deriveEdges(events, heldControls = new Set()) {
    const press = new Set();
    const release = new Set();
    const held = new Set(heldControls);
    let segmentPress = new Set();
    let segmentRelease = new Set();

    const flush = () => {
      for (const control of segmentPress) {
        press.add(control);
      }
      for (const control of segmentRelease) {
        release.add(control);
      }
      segmentPress = new Set();
      segmentRelease = new Set();
    };

    for (const event of events) {
      if (event.kind === 'press') {
        if (!held.has(event.control)) {
          held.add(event.control);
          segmentPress.add(event.control);
        }
      } else if (event.kind === 'release') {
        if (held.has(event.control)) {
          held.delete(event.control);
          segmentRelease.add(event.control);
        }
      } else if (event.kind === 'interrupt') {
        if (event.reason === 'blur' || event.reason === 'visibility') {
          segmentPress = new Set();
          segmentRelease = new Set();
          held.clear();
        } else if (event.reason === 'pointer-exit') {
          for (const control of [...held]) {
            if (controlKind(control) === ControlKind.POINTER) {
              segmentRelease.add(control);
              held.delete(control);
            }
          }
        } else if (event.reason === 'touch-cancel' && event.control) {
          held.delete(event.control);
        }
      }
    }
    flush();
    return { press, release, held };
  }
}
