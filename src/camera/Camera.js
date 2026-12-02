import {
  DEFAULT_BOUNDS,
  DEFAULT_POSITION,
  DEFAULT_ROTATION,
  DEFAULT_VIEWPORT,
  DEFAULT_ZOOM,
  CameraState
} from './config.js';

/** Opaque camera handle. All reads and writes go through the owning manager. */
export class Camera {
  constructor(entityId, owner, registrationOrder) {
    this._id = entityId;
    this._entityId = entityId;
    this._owner = owner;
    this._registrationOrder = registrationOrder;
    this._state = CameraState.LIVE;
    this._position = { x: DEFAULT_POSITION.x, y: DEFAULT_POSITION.y };
    this._rotation = DEFAULT_ROTATION;
    this._zoom = DEFAULT_ZOOM;
    this._viewport = { width: DEFAULT_VIEWPORT.width, height: DEFAULT_VIEWPORT.height };
    this._bounds = DEFAULT_BOUNDS;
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
