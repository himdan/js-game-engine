import { DEFAULT_POSITION, DEFAULT_ROTATION, DEFAULT_SCALE, TransformState } from './config.js';

/** Opaque transform handle. All reads and writes go through the owning manager. */
export class Transform {
  constructor(entityId, owner, registrationOrder) {
    this._id = entityId;
    this._entityId = entityId;
    this._owner = owner;
    this._registrationOrder = registrationOrder;
    this._state = TransformState.LIVE;
    this._local = {
      position: { x: DEFAULT_POSITION.x, y: DEFAULT_POSITION.y },
      rotation: DEFAULT_ROTATION,
      scale: DEFAULT_SCALE
    };
    this._parentId = null;
  }

  get id() {
    return this._id;
  }

  get entityId() {
    return this._entityId;
  }

  get state() {
    return this._state;
  }
}
