import { ManagerState } from './config.js';

/** Skeleton registry; activation and frame handoff are added by later tasks. */
export class SceneManager {
  constructor() {
    this._state = ManagerState.DETACHED;
    this._registry = new Map();
    this._activeScene = null;
  }

  get state() {
    return this._state;
  }

  get sceneNames() {
    return Object.freeze([...this._registry.keys()]);
  }

  get activeScene() {
    return this._state === ManagerState.ACTIVE ? this._activeScene?.name ?? null : null;
  }
}
