/**
 * Compatibility Layer for Node.js 0.8+
 * Local to this package - contains only needed functions.
 */
import fs from 'fs';
import Module from 'module';
import os from 'os';
import path from 'path';

// Use existing require in CJS, or createRequire in ESM (Node 12.2+)
// `node -e`, `node -p` and stdin scripts define require and __filename as globals, so a typeof check alone
// sends the ESM build down the CJS branch there; only the CJS build has module-scoped bindings that differ from the globals.
const _require = typeof require !== 'undefined' && require !== global.require ? require : Module.createRequire(import.meta.url);

export function homedir(): string {
  return typeof os.homedir === 'function' ? os.homedir() : require('homedir-polyfill')();
}

/**
 * String.prototype.endsWith wrapper for Node.js 0.8+
 * - Uses native endsWith on Node 4.0+ / ES2015+
 * - Falls back to lastIndexOf on Node 0.8-3.x
 */
const hasEndsWith = typeof String.prototype.endsWith === 'function';
export function stringEndsWith(str: string, search: string, position?: number): boolean {
  if (hasEndsWith) return str.endsWith(search, position);
  const len = position === undefined ? str.length : position;
  return len >= search.length && str.lastIndexOf(search) === len - search.length;
}

/**
 * Recursive mkdir for Node.js 0.8+
 */
export function mkdirpSync(dir: string): void {
  const mkdirp = _require('mkdirp-classic');
  mkdirp.sync(dir);
}

/**
 * Recursive rm for Node.js 0.8+
 */
export function rmSync(dir: string): void {
  const safeRmSync = _require('fs-remove-compat').safeRmSync;
  safeRmSync(dir);
}

/**
 * Read directory entries with types for Node.js 0.8+
 * Returns array of {name, isDirectory()}
 */
export interface DirEntry {
  name: string;
  isDirectory(): boolean;
}

export function readdirWithTypes(dir: string): DirEntry[] {
  const names = fs.readdirSync(dir);
  return names.map((name) => {
    const fullPath = path.join(dir, name);
    let stat: fs.Stats;
    try {
      stat = fs.statSync(fullPath);
    } catch (_e) {
      // If stat fails, treat as non-directory
      return { name: name, isDirectory: () => false };
    }
    return {
      name: name,
      isDirectory: () => stat.isDirectory(),
    };
  });
}

/**
 * Object.assign wrapper for Node.js 0.8+
 * - Uses native Object.assign on Node 4.0+
 * - Falls back to manual property copy on Node 0.8-3.x
 */
const hasObjectAssign = typeof Object.assign === 'function';
const _hasOwnProperty = Object.prototype.hasOwnProperty;

export function objectAssign<T, U>(target: T, source: U): T & U {
  if (hasObjectAssign) return Object.assign(target as unknown as object, source) as T & U;

  for (const key in source) {
    if (_hasOwnProperty.call(source, key)) (target as Record<string, unknown>)[key] = source[key];
  }
  return target as T & U;
}
