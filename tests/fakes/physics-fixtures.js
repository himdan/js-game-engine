export function makeOwner(label = 'owner') {
  return { label, marker: Symbol(label) };
}

export function rectangle(width = 10, height = 10) {
  return { type: 'rectangle', width, height };
}

export function circle(radius = 5) {
  return { type: 'circle', radius };
}

export function foreignTarget(otherManager, name = 'foreign') {
  return otherManager.register(name, makeOwner(name), rectangle());
}

export function captureObservations(manager) {
  const seen = [];
  return {
    seen,
    read() {
      const observation = manager.collisions();
      seen.push(observation);
      return observation;
    }
  };
}

export function dynamicBodyOptions(overrides = {}) {
  return { bodyType: 'DYNAMIC', mass: 1, restitution: 0, ...overrides };
}

export function staticBodyOptions(overrides = {}) {
  return { bodyType: 'STATIC', mass: 1, restitution: 0, ...overrides };
}

export function kinematicBodyOptions(overrides = {}) {
  return { bodyType: 'KINEMATIC', mass: 1, restitution: 0, ...overrides };
}

export function createFakeEventManager({ failPublish = false } = {}) {
  const published = [];
  let attached = true;
  return {
    published,
    attach() { attached = true; },
    publish(type, payload) {
      if (failPublish) {
        const err = new Error('queue full');
        err.code = 'QUEUE_FULL';
        throw err;
      }
      published.push(Object.freeze({ type, payload }));
      return Object.freeze({ type, payload });
    },
    get attached() { return attached; }
  };
}
