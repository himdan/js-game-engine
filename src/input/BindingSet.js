import { controlKind, ControlKind, emptyBindingData } from './config.js';

const NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const TOP_LEVEL_FIELDS = new Set(['actions', 'keyboardOnly']);

function diagnostic(code, message, field) {
  return Object.freeze({ code, message, field });
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Validates the complete plain-data structure and returns a normalized value plus every
 * diagnostic found in one pass. The caller applies `value` only when `ok` is true.
 */
export function normalizeBindingData(data) {
  const diagnostics = [];
  const source = data === undefined ? emptyBindingData() : data;

  if (!isPlainObject(source)) {
    return {
      ok: false,
      diagnostics: Object.freeze([
        diagnostic('INVALID_BINDING', 'Binding set must be a plain object', 'bindings')
      ]),
      value: null
    };
  }

  for (const key of Object.keys(source)) {
    if (!TOP_LEVEL_FIELDS.has(key)) {
      diagnostics.push(
        diagnostic('INVALID_BINDING', `Unknown binding set field: ${key}`, key)
      );
    }
  }

  const rawActions = source.actions === undefined ? {} : source.actions;
  if (!isPlainObject(rawActions)) {
    diagnostics.push(
      diagnostic('INVALID_BINDING', 'Binding set actions must be an object', 'actions')
    );
  }

  const rawKeyboardOnly = source.keyboardOnly === undefined ? [] : source.keyboardOnly;
  if (!Array.isArray(rawKeyboardOnly)) {
    diagnostics.push(
      diagnostic('INVALID_BINDING', 'keyboardOnly must be a list of action names', 'keyboardOnly')
    );
  }

  const actions = {};
  const owners = new Map();

  if (isPlainObject(rawActions)) {
    for (const [name, controls] of Object.entries(rawActions)) {
      if (
        typeof name !== 'string' ||
        name.length === 0 ||
        name.trim() !== name ||
        !NAME_PATTERN.test(name)
      ) {
        diagnostics.push(
          diagnostic('INVALID_BINDING', `Malformed action name: ${String(name)}`, String(name))
        );
        continue;
      }
      if (!Array.isArray(controls) || controls.length === 0) {
        diagnostics.push(
          diagnostic('INVALID_BINDING', `Action ${name} must have at least one control`, name)
        );
        continue;
      }

      const normalized = [];
      const seen = new Set();
      for (const control of controls) {
        if (typeof control !== 'string' || controlKind(control) === null) {
          diagnostics.push(
            diagnostic('UNSUPPORTED_CONTROL', `Unsupported control identity: ${String(control)}`, String(control))
          );
          continue;
        }
        if (seen.has(control)) {
          continue;
        }
        seen.add(control);
        normalized.push(control);

        const previous = owners.get(control);
        if (previous !== undefined && previous !== name) {
          diagnostics.push(
            diagnostic(
              'CONFLICTING_BINDING',
              `Control ${control} is bound to both ${previous} and ${name}`,
              control
            )
          );
        } else if (previous === undefined) {
          owners.set(control, name);
        }
      }
      actions[name] = Object.freeze(normalized);
    }
  }

  const keyboardOnly = [];
  if (Array.isArray(rawKeyboardOnly)) {
    for (const name of rawKeyboardOnly) {
      if (typeof name !== 'string' || !NAME_PATTERN.test(name)) {
        diagnostics.push(
          diagnostic('INVALID_BINDING', `Malformed keyboard-only action name: ${String(name)}`, String(name))
        );
        continue;
      }
      if (!Object.prototype.hasOwnProperty.call(actions, name)) {
        diagnostics.push(
          diagnostic('INVALID_BINDING', `Keyboard-only action has no binding: ${name}`, name)
        );
        continue;
      }
      keyboardOnly.push(name);
      const hasKeyboard = actions[name].some(
        (control) => controlKind(control) === ControlKind.KEYBOARD
      );
      if (!hasKeyboard) {
        diagnostics.push(
          diagnostic(
            'MISSING_KEYBOARD_CONTROL',
            `Keyboard-only action ${name} has no keyboard control`,
            name
          )
        );
      }
    }
  }

  return {
    ok: diagnostics.length === 0,
    diagnostics: Object.freeze(diagnostics),
    value:
      diagnostics.length === 0
        ? Object.freeze({
            actions: Object.freeze(actions),
            keyboardOnly: Object.freeze(keyboardOnly)
          })
        : null
  };
}

/** Immutable, already-validated binding set. */
export class BindingSet {
  constructor(normalized) {
    const value = normalized ?? emptyBindingData();
    this._actions = Object.freeze({ ...value.actions });
    this._keyboardOnly = Object.freeze([...value.keyboardOnly]);
  }

  get actions() {
    return this._actions;
  }

  get keyboardOnly() {
    return this._keyboardOnly;
  }

  exportPlain() {
    const actions = {};
    for (const [name, controls] of Object.entries(this._actions)) {
      actions[name] = [...controls];
    }
    return { actions, keyboardOnly: [...this._keyboardOnly] };
  }
}
