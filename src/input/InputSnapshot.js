import { SNAPSHOT_FIELDS } from './config.js';

const ACTION_STATE_CACHE = new Map();

function frozenActionState(active, pressed, released) {
  const key = `${active ? 1 : 0}${pressed ? 1 : 0}${released ? 1 : 0}`;
  let value = ACTION_STATE_CACHE.get(key);
  if (value === undefined) {
    value = Object.freeze({ active, pressed, released });
    ACTION_STATE_CACHE.set(key, value);
  }
  return value;
}

/** Builds a deeply frozen, cycle-stable snapshot value. */
export function createSnapshot({ state, cycleNumber, actions, pointer, touches }) {
  const frozenActions = {};
  for (const name in actions) {
    const value = actions[name];
    frozenActions[name] = frozenActionState(
      Boolean(value.active),
      Boolean(value.pressed),
      Boolean(value.released)
    );
  }
  Object.freeze(frozenActions);

  const frozenTouches = touches.map((touch) =>
    Object.freeze({
      id: touch.id,
      active: Boolean(touch.active),
      x: touch.x,
      y: touch.y
    })
  );
  Object.freeze(frozenTouches);

  return Object.freeze({
    state,
    cycleNumber,
    actions: frozenActions,
    pointer: Object.freeze({
      x: pointer.x,
      y: pointer.y,
      inside: Boolean(pointer.inside)
    }),
    touches: frozenTouches
  });
}

export { SNAPSHOT_FIELDS };
