/** Physical control vocabulary shared by binding validation and source adapters. */
export const ControlKind = Object.freeze({
  KEYBOARD: 'keyboard',
  POINTER: 'pointer',
  TOUCH: 'touch'
});

const NAMED_KEYS = new Set([
  'Space',
  'Enter',
  'KeyEnter',
  'Escape',
  'Tab',
  'Backspace',
  'Delete',
  'Insert',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'CapsLock',
  'NumLock',
  'ScrollLock',
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
  'ContextMenu',
  'Minus',
  'Equal',
  'Comma',
  'Period',
  'Slash',
  'Backslash',
  'BracketLeft',
  'BracketRight',
  'Quote',
  'Backquote',
  'IntlBackslash'
]);

const KEY_PATTERNS = [
  /^Key[A-Z]$/,
  /^Digit[0-9]$/,
  /^Numpad(?:[0-9]|Add|Subtract|Multiply|Divide|Decimal|Enter|Equal|Comma)$/,
  /^Arrow(?:Up|Down|Left|Right)$/,
  /^F(?:[1-9]|1[0-9]|2[0-4])$/
];

const POINTER_PATTERN = /^button:(0|[1-9][0-9]*)$/;
const TOUCH_PATTERN = /^touch:([A-Za-z0-9][A-Za-z0-9._-]*)$/;

const KIND_CACHE = new Map();

/** Returns the device family for a supported identity, or null otherwise. */
export function controlKind(identity) {
  if (typeof identity !== 'string') {
    return null;
  }
  const cached = KIND_CACHE.get(identity);
  if (cached !== undefined) {
    return cached;
  }
  let kind = null;
  if (NAMED_KEYS.has(identity) || KEY_PATTERNS.some((pattern) => pattern.test(identity))) {
    kind = ControlKind.KEYBOARD;
  } else if (POINTER_PATTERN.test(identity)) {
    kind = ControlKind.POINTER;
  } else if (TOUCH_PATTERN.test(identity)) {
    kind = ControlKind.TOUCH;
  }
  KIND_CACHE.set(identity, kind);
  return kind;
}

export function isSupportedControl(identity) {
  return controlKind(identity) !== null;
}

export function touchId(identity) {
  const match = TOUCH_PATTERN.exec(identity ?? '');
  return match ? match[1] : null;
}

export function pointerIndex(identity) {
  const match = POINTER_PATTERN.exec(identity ?? '');
  return match ? Number(match[1]) : null;
}

/** Fresh empty binding data; no game-specific defaults. */
export function emptyBindingData() {
  return { actions: {}, keyboardOnly: [] };
}

export const EMPTY_BINDINGS = Object.freeze({
  actions: Object.freeze({}),
  keyboardOnly: Object.freeze([])
});

export const SNAPSHOT_FIELDS = Object.freeze([
  'state',
  'cycleNumber',
  'actions',
  'pointer',
  'touches'
]);

export const EVENT_SOURCE_CAPABILITY = 'event-source';
