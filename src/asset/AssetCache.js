export class AssetCache {
  constructor() {
    this._entries = new Map(); // key -> { key, kind, handle, state, inFlight, dependencies, result, failure }
    this._order = [];
  }

  has(key) { return this._entries.has(key); }
  get(key) { return this._entries.get(key) ?? null; }
  keys() { return Object.freeze([...this._order]); }
  size() { return this._entries.size; }

  set(entry) {
    if (!this._entries.has(entry.key)) this._order.push(entry.key);
    this._entries.set(entry.key, entry);
    return entry;
  }

  delete(key) {
    const existed = this._entries.delete(key);
    if (existed) this._order = this._order.filter((k) => k !== key);
    return existed;
  }

  clear() {
    this._entries.clear();
    this._order = [];
  }

  entries() {
    return this._order.map((k) => this._entries.get(k)).filter(Boolean);
  }
}
