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
