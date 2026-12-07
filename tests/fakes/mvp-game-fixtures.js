export function createMvpCapabilities() {
  return {
    'image.decode': async ({ source }) => ({ kind: 'image', source, width: 16, height: 16, decoded: true })
  };
}

export function createMissingAssetCapabilities() {
  return {
    'image.decode': async () => {
      throw new Error('missing');
    }
  };
}

export const WIN_SCRIPT = Object.freeze([
  { frame: 0, actions: ['right'] }
]);
