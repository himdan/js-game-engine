import { Engine, InputController, LifecycleState } from '../../src/index.js';

const canvas = document.querySelector('#game');
const context = canvas.getContext('2d');

const surface = {
  get logicalWidth() {
    return canvas.width;
  },
  get logicalHeight() {
    return canvas.height;
  },
  get bounds() {
    const rect = canvas.getBoundingClientRect();
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  }
};

/** Minimal browser adapter; production games may replace it with their own source. */
function createBrowserSource(target) {
  let sequence = 0;
  const listeners = new Set();
  const handlers = [];

  const emit = (event) => {
    sequence += 1;
    const delivered = { ...event, sequence };
    for (const listener of [...listeners]) {
      listener(delivered);
    }
  };

  const point = (clientX, clientY) => ({ x: clientX, y: clientY });
  const listen = (node, type, handler) => {
    node.addEventListener(type, handler);
    handlers.push([node, type, handler]);
  };

  const browserHandlers = {
    keydown: (event) => emit({ kind: 'press', control: event.code }),
    keyup: (event) => emit({ kind: 'release', control: event.code }),
    pointerdown: (event) =>
      emit({
        kind: 'press',
        control: `button:${event.button}`,
        position: point(event.clientX, event.clientY)
      }),
    pointerup: (event) =>
      emit({
        kind: 'release',
        control: `button:${event.button}`,
        position: point(event.clientX, event.clientY)
      }),
    pointermove: (event) => emit({ kind: 'move', position: point(event.clientX, event.clientY) }),
    pointerleave: () => emit({ kind: 'interrupt', reason: 'pointer-exit' }),
    blur: () => emit({ kind: 'interrupt', reason: 'blur' }),
    visibilitychange: () => {
      if (document.hidden) {
        emit({ kind: 'interrupt', reason: 'visibility' });
      }
    },
    touchstart: (event) => {
      for (const touch of event.changedTouches) {
        emit({
          kind: 'press',
          control: `touch:${touch.identifier}`,
          position: point(touch.clientX, touch.clientY)
        });
      }
    },
    touchend: (event) => {
      for (const touch of event.changedTouches) {
        emit({
          kind: 'release',
          control: `touch:${touch.identifier}`,
          position: point(touch.clientX, touch.clientY)
        });
      }
    },
    touchcancel: (event) => {
      for (const touch of event.changedTouches) {
        emit({
          kind: 'interrupt',
          reason: 'touch-cancel',
          control: `touch:${touch.identifier}`
        });
      }
    }
  };

  return {
    capabilities: new Set(['event-source', 'keyboard', 'pointer', 'touch']),
    addEventListener(listener) {
      if (listeners.size === 0) {
        listen(window, 'keydown', browserHandlers.keydown);
        listen(window, 'keyup', browserHandlers.keyup);
        listen(window, 'blur', browserHandlers.blur);
        listen(document, 'visibilitychange', browserHandlers.visibilitychange);
        listen(target, 'pointerdown', browserHandlers.pointerdown);
        listen(target, 'pointerup', browserHandlers.pointerup);
        listen(target, 'pointermove', browserHandlers.pointermove);
        listen(target, 'pointerleave', browserHandlers.pointerleave);
        listen(target, 'touchstart', browserHandlers.touchstart);
        listen(target, 'touchend', browserHandlers.touchend);
        listen(target, 'touchcancel', browserHandlers.touchcancel);
      }
      listeners.add(listener);
    },
    removeEventListener(listener) {
      listeners.delete(listener);
      if (listeners.size === 0) {
        for (const [node, type, handler] of handlers.splice(0)) {
          node.removeEventListener(type, handler);
        }
      }
    }
  };
}

const input = new InputController({
  surface,
  source: createBrowserSource(canvas),
  bindings: {
    actions: {
      left: ['KeyA', 'ArrowLeft'],
      right: ['KeyD', 'ArrowRight'],
      jump: ['Space', 'button:0', 'touch:1']
    },
    keyboardOnly: []
  }
});

const engine = new Engine({ canvas, width: canvas.width, height: canvas.height });
engine.attachInput(input);
await engine.initialize();

engine.setUpdateHook(() => {});

engine.setRenderHook(() => {
  const snapshot = input.snapshot;
  context.fillStyle = '#e6e9f0';
  context.font = '18px system-ui, sans-serif';
  let row = 0;
  for (const [name, state] of Object.entries(snapshot.actions)) {
    const label = `${name}: ${state.active ? 'held' : 'up'}${state.pressed ? ' + press' : ''}${
      state.released ? ' + release' : ''
    }`;
    context.fillText(label, 24, 40 + row * 28);
    row += 1;
  }
  context.fillText(
    `pointer: ${Math.round(snapshot.pointer.x)},${Math.round(snapshot.pointer.y)} inside=${snapshot.pointer.inside}`,
    24,
    40 + row * 28
  );
  context.fillText(`touches: ${snapshot.touches.length}`, 24, 40 + (row + 1) * 28);
});
engine.start();

document.querySelector('#pause').addEventListener('click', () => engine.pause());
document.querySelector('#resume').addEventListener('click', () => {
  if (engine.state === LifecycleState.PAUSED) {
    engine.resume();
  }
});
document.querySelector('#dispose').addEventListener('click', () => engine.dispose());
