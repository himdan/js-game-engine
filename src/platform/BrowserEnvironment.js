export function detectBrowserEnvironment(environment = globalThis) {
  const missing = [];
  const documentObject = environment.document;

  if (!documentObject || typeof documentObject.querySelector !== 'function') {
    missing.push('document.querySelector');
  }
  if (typeof documentObject?.addEventListener !== 'function') {
    missing.push('document.addEventListener');
  }
  if (
    typeof documentObject?.visibilityState !== 'string' &&
    typeof documentObject?.hidden !== 'boolean'
  ) {
    missing.push('document.visibilityState');
  }
  if (typeof environment.requestAnimationFrame !== 'function') {
    missing.push('requestAnimationFrame');
  }
  if (typeof environment.cancelAnimationFrame !== 'function') {
    missing.push('cancelAnimationFrame');
  }
  if (typeof environment.performance?.now !== 'function' && typeof environment.clock?.now !== 'function') {
    missing.push('performance.now');
  }

  return Object.freeze(missing);
}
