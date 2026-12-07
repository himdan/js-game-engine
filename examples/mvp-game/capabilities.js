export function createBrowserCapabilities() {
  return {
    'image.decode': async ({ source }) => {
      const url = typeof source === 'string' ? source : source?.url;
      if (!url) return { kind: 'image', source, width: 16, height: 16, placeholder: true };
      const img = new Image();
      img.decoding = 'async';
      const loaded = new Promise((resolve, reject) => {
        img.onload = () => resolve({ kind: 'image', source, width: img.naturalWidth || 16, height: img.naturalHeight || 16, image: img });
        img.onerror = () => reject(new Error(`Image failed: ${url}`));
      });
      img.src = url;
      return loaded;
    },
    'text.read': async ({ source }) => {
      if (typeof source === 'string' && source.trim().startsWith('{')) return source;
      const url = typeof source === 'string' ? source : source?.url;
      if (!url) return JSON.stringify(source ?? {});
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Text fetch failed: ${res.status}`);
      return res.text();
    }
  };
}

export function attachBrowserControls({ windowObj = window, onActions, onPauseToggle, onRestart }) {
  const keys = new Set();
  const actions = () => {
    const a = [];
    if (keys.has('ArrowLeft') || keys.has('KeyA')) a.push('left');
    if (keys.has('ArrowRight') || keys.has('KeyD')) a.push('right');
    if (keys.has('ArrowUp') || keys.has('KeyW')) a.push('up');
    if (keys.has('ArrowDown') || keys.has('KeyS')) a.push('down');
    return a;
  };

  const onKeyDown = (e) => {
    keys.add(e.code);
    if (e.code === 'Escape' || e.code === 'KeyP') onPauseToggle?.();
    if (e.code === 'KeyR') onRestart?.();
  };
  const onKeyUp = (e) => { keys.delete(e.code); };
  const onBlur = () => { keys.clear(); };

  windowObj.addEventListener('keydown', onKeyDown);
  windowObj.addEventListener('keyup', onKeyUp);
  windowObj.addEventListener('blur', onBlur);

  return {
    getActions: actions,
    dispose() {
      windowObj.removeEventListener('keydown', onKeyDown);
      windowObj.removeEventListener('keyup', onKeyUp);
      windowObj.removeEventListener('blur', onBlur);
      keys.clear();
    }
  };
}
