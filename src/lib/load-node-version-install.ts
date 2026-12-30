import installModule from 'install-module-linked-compat';
import type { InstallOptions, InstallResult } from 'node-version-install';
import path from 'path';
import url from 'url';

// `node -e`, `node -p` and stdin scripts define require and __filename as globals, so a typeof check alone
// sends the ESM build down the CJS branch there; only the CJS build has module-scoped bindings that differ from the globals.
const isCJS = typeof require !== 'undefined' && require !== global.require;
const _dirname = path.dirname(typeof __filename !== 'undefined' && __filename !== global.__filename ? __filename : url.fileURLToPath(import.meta.url));
const nodeModules = path.join(_dirname, '..', '..', '..', 'node_modules');
const moduleName = 'node-version-install';

type InstallCallback = (err?: Error | null, results?: InstallResult[]) => void;
type InstallVersionFn = (version: string, options: InstallOptions, callback: InstallCallback) => void;

let cached: InstallVersionFn | undefined;

function loadModule(moduleName: string, callback: (err: Error | null, mod: InstallVersionFn | null) => void) {
  if (!isCJS) {
    import(moduleName)
      .then((mod) => {
        callback(null, mod?.default ?? null);
      })
      .catch((err) => callback(err instanceof Error ? err : new Error(String(err)), null));
  } else {
    try {
      callback(null, require(moduleName));
    } catch (err) {
      callback(err instanceof Error ? err : new Error(String(err)), null);
    }
  }
}

export default function loadNodeVersionInstall(callback: (err?: Error | null, installVersion?: InstallVersionFn) => void): void {
  if (cached !== undefined) return callback(undefined, cached);

  installModule(moduleName, nodeModules, {}, (err) => {
    if (err) return callback(err);
    loadModule(moduleName, (err, _cached) => {
      if (err) return callback(err instanceof Error ? err : new Error(String(err)));
      if (!_cached) return callback(new Error(`Failed to load ${moduleName}`));
      cached = _cached;
      callback(undefined, cached);
    });
  });
}
