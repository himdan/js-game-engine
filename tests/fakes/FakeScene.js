import { Scene } from '../../src/scene/Scene.js';
import { SCENE_NOTIFICATIONS } from '../../src/scene/config.js';

/** Deterministic Scene double: shared sequence log, injected failures and extra hooks. */
export class FakeScene extends Scene {
  constructor(name, options = {}) {
    const state = {
      log: options.log ?? [],
      failures: new Map(),
      hooks: new Map(Object.entries(options.hooks ?? {}))
    };
    const notifications = {};
    for (const notification of SCENE_NOTIFICATIONS) {
      notifications[notification] = (timing, scene) => {
        state.log.push({
          sequence: state.log.length + 1,
          scene: scene.name,
          notification,
          timing
        });
        const failure = state.failures.get(notification);
        if (failure) {
          if (failure.once) {
            state.failures.delete(notification);
          }
          throw failure.error;
        }
        state.hooks.get(notification)?.(timing, scene);
      };
    }
    super(name, notifications);
    this._fakeState = state;
  }

  get events() {
    return Object.freeze(this._fakeState.log.slice());
  }

  notificationCount(notification) {
    return this._fakeState.log.filter(
      (entry) => entry.notification === notification && entry.scene === this.name
    ).length;
  }

  failOn(notification, error, options = {}) {
    this._fakeState.failures.set(notification, {
      error,
      once: options.once ?? true
    });
    return this;
  }

  clearFailures() {
    this._fakeState.failures.clear();
    return this;
  }

  setHook(notification, fn) {
    if (typeof fn !== 'function') {
      this._fakeState.hooks.delete(notification);
    } else {
      this._fakeState.hooks.set(notification, fn);
    }
    return this;
  }

  clearLog() {
    this._fakeState.log.splice(0);
    return this;
  }
}
