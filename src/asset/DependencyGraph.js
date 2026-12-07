import { ASSET_ERROR_CODES, AssetError } from '../errors/AssetError.js';

function err(code, message, field, details) {
  return new AssetError(code, message, { phase: 'resolve', field, details });
}

export class DependencyGraph {
  constructor() {
    this._deps = new Map(); // key -> string[]
  }

  register(key, dependencies = []) {
    if (!Array.isArray(dependencies) || dependencies.some((d) => typeof d !== 'string' || d.trim().length === 0)) {
      throw err(ASSET_ERROR_CODES.INVALID_KEY, 'Dependencies must be an array of non-empty strings', 'dependencies', { key });
    }
    this._deps.set(key, Object.freeze(dependencies.map((d) => d.trim())));
  }

  get(key) { return this._deps.get(key) ?? Object.freeze([]); }

  /** Returns keys in deterministic load order (deps before dependents). */
  resolve(rootKey, knownKeys) {
    const order = [];
    const visiting = new Set();
    const visited = new Set();

    const visit = (key, stack) => {
      if (visited.has(key)) return;
      if (visiting.has(key)) {
        const cycle = [...stack.slice(stack.indexOf(key)), key];
        throw err(ASSET_ERROR_CODES.DEPENDENCY_CYCLE, `Dependency cycle detected: ${cycle.join(' -> ')}`, 'dependencies', { key, cycle });
      }
      if (!knownKeys.has(key) && key !== rootKey) {
        throw err(ASSET_ERROR_CODES.MISSING_DEPENDENCY, `Missing dependency '${key}'`, 'dependencies', { key, from: stack[stack.length - 1] ?? rootKey });
      }
      visiting.add(key);
      const deps = this._deps.get(key) ?? [];
      for (const dep of deps) visit(dep, [...stack, key]);
      visiting.delete(key);
      visited.add(key);
      order.push(key);
    };

    visit(rootKey, []);
    return Object.freeze(order);
  }

  clear() { this._deps.clear(); }
}
