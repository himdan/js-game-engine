const links = new WeakMap();

/** Opaque, frozen handle whose identity and name are the only public properties. */
export class Asset {
  constructor(id, name, owner, record) {
    links.set(this, { owner, record });
    Object.defineProperties(this, {
      _id: { value: id, enumerable: false, configurable: false, writable: false },
      _name: { value: name, enumerable: false, configurable: false, writable: false }
    });
    Object.freeze(this);
  }

  get id() {
    return this._id;
  }

  get name() {
    return this._name;
  }
}

export function ownerOfAsset(handle) {
  return handle instanceof Asset ? (links.get(handle)?.owner ?? null) : null;
}

export function recordOfAsset(handle) {
  return handle instanceof Asset ? (links.get(handle)?.record ?? null) : null;
}
