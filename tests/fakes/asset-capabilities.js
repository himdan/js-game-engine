export function createFakeCapabilities(overrides = {}) {
  const calls = [];
  const caps = {
    'image.decode': async ({ source, key }) => {
      calls.push({ name: 'image.decode', source, key });
      return { kind: 'image', source, decoded: true };
    },
    'text.read': async ({ source, key }) => {
      calls.push({ name: 'text.read', source, key });
      return typeof source === 'string' ? source : JSON.stringify(source);
    },
    'audio.resolve': async ({ source, key }) => {
      calls.push({ name: 'audio.resolve', source, key });
      return { kind: 'audio', source, resolved: true };
    },
    ...overrides
  };
  return { capabilities: caps, calls };
}

export function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
