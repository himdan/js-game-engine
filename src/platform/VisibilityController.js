export class VisibilityController {
  constructor(documentObject, options = {}) {
    this._document = documentObject;
    this._policy = options.policy ?? 'suspend';
    this._onHidden = options.onHidden;
    this._onVisible = options.onVisible;
    this._autoSuspended = false;
    this._attached = false;
    this._handler = () => this.handleChange();
  }

  attach() {
    if (this._policy !== 'suspend' || this._attached || !this._document?.addEventListener) {
      return;
    }
    this._document.addEventListener('visibilitychange', this._handler);
    this._attached = true;
  }

  detach() {
    if (!this._attached || !this._document?.removeEventListener) {
      this._attached = false;
      return;
    }
    this._document.removeEventListener('visibilitychange', this._handler);
    this._attached = false;
    this._autoSuspended = false;
  }

  handleChange() {
    const hidden =
      this._document?.hidden === true || this._document?.visibilityState === 'hidden';

    if (hidden) {
      const suspended = this._onHidden?.() === true;
      if (suspended) {
        this._autoSuspended = true;
      }
      return;
    }

    if (this._autoSuspended) {
      this._onVisible?.();
      this._autoSuspended = false;
    }
  }

  get isAttached() {
    return this._attached;
  }

  get autoSuspended() {
    return this._autoSuspended;
  }
}
