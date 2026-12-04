export function makeRenderOwner(label = 'owner') {
  return { label };
}

export class FakeRenderCameraManager {
  constructor() {
    this._active = null;
  }

  setActiveCameraState(state) {
    this._active = state ? structuredClone(state) : null;
  }

  getActiveCameraState() {
    return this._active ? structuredClone(this._active) : null;
  }
}

export class FakeRenderAssetManager {
  constructor() {
    this._byId = new Map();
    this._byName = new Map();
  }

  registerAsset({ id, name, state = 'LOADED', handle = null }) {
    const record = { id, name, state, handle: handle ?? { id, name } };
    this._byId.set(id, record);
    this._byName.set(name, record);
    return record.handle;
  }

  setAssetState(id, state) {
    const rec = this._byId.get(id);
    if (rec) rec.state = state;
  }

  resolve(target) {
    if (target && typeof target === 'object') {
      for (const rec of this._byId.values()) {
        if (rec.handle === target) return rec;
      }
      return null;
    }
    if (Number.isInteger(target)) return this._byId.get(target) ?? null;
    if (typeof target === 'string') return this._byName.get(target.trim()) ?? null;
    return null;
  }

  isDrawableSource(source) {
    const rec = this.resolve(source);
    return rec?.state === 'LOADED';
  }
}
