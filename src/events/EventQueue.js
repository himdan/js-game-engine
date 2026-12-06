export class EventQueue {
  constructor(capacity) {
    this.capacity = capacity;
    this._items = [];
    this.publishedCount = 0;
    this.drainedCount = 0;
  }

  get size() {
    return this._items.length;
  }

  push(record) {
    this._items.push(record);
    this.publishedCount += 1;
  }

  snapshot() {
    return Object.freeze([...this._items]);
  }

  drain() {
    const drained = Object.freeze([...this._items]);
    this.drainedCount += this._items.length;
    this._items.length = 0;
    return drained;
  }

  clear() {
    this.drainedCount += this._items.length;
    this._items.length = 0;
  }
}
