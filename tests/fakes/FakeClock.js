export class FakeClock {
  constructor(now = 0) {
    this.time = now;
  }

  now() {
    return this.time;
  }

  advance(milliseconds) {
    this.time += milliseconds;
    return this.time;
  }

  set(milliseconds) {
    this.time = milliseconds;
  }
}
