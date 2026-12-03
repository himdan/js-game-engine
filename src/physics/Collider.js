const links = new WeakMap();

/** Opaque, frozen handle whose identity and name are the only public properties. */
export class Collider {
  constructor(id, name, owner, record) {
    links.set(this, { owner, record });
    Object.defineProperties(this, {
      _id: { value: id, enumerable: false, configurable: false, writable: false },
      _name: {
        value: name,
        enumerable: false,
        configurable: false,
        writable: false
      }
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

export function ownerOfCollider(handle) {
  return handle instanceof Collider ? (links.get(handle)?.owner ?? null) : null;
}

export function recordOfCollider(handle) {
  return handle instanceof Collider ? (links.get(handle)?.record ?? null) : null;
}
