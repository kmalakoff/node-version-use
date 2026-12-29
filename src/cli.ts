import exit from 'exit-compat';
import fs from 'fs';
import getopts from 'getopts-compat';
import Module from 'module';
import path from 'path';
import url from 'url';
import { isCommand, runCommand } from './commands/index.ts';
import type { UseError, UseOptions, UseResult } from './types.ts';

// `node -e`, `node -p` and stdin scripts define require and __filename as globals, so a typeof check alone
// sends the ESM build down the CJS branch there; only the CJS build has module-scoped bindings that differ from the globals.
const isCJS = typeof require !== 'undefined' && require !== global.require;
const _require = typeof require !== 'undefined' && require !== global.require ? require : Module.createRequire(import.meta.url);
const __dirname = path.dirname(typeof __filename !== 'undefined' && __filename !== global.__filename ? __filename : url.fileURLToPath(import.meta.url));

const ERROR_CODE = 13;

function getVersion(): string {
  const packagePath = path.join(__dirname, '..', '..', 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
  return packageJson.version;
}

function printHelp(name: string): void {
  const version = getVersion();
  console.log(`${name} v${version}`);
  console.log('');
  console.log(`Usage: ${name} [options] <version> <command> [args...]`);
  console.log(`       ${name} <subcommand> [args...]`);
  console.log('');
  console.log('Run commands with specific Node.js versions');
  console.log('');
  console.log('Subcommands:');
  console.log('  default [version]  Set or display the global default Node version');
  console.log('  local [version]    Set or display the local Node version (.nvmrc)');
  console.log('  install <version>  Download and install a Node version');
  console.log('  uninstall <version> Remove an installed Node version');
  console.log('  list               List installed Node versions');
  console.log('  which              Show which Node version would be used');
  console.log('  setup              Install/reinstall binaries to ~/.nvu/bin');
  console.log('  teardown           Remove binaries from ~/.nvu/bin');
  console.log('');
  console.log('Options:');
  console.log('  -v, --version      Print version number');
  console.log('  -h, --help         Print this help message');
  console.log('  -r, --range        Range type (major, minor, patch) with filters (lts, even, odd)');
  console.log('                     Default: major,lts (newest release of every long-term line)');
  console.log('  -d, --desc         Sort versions in descending order');
  console.log('  -e, --expanded     Use expanded version format');
  console.log('  -s, --streaming    Enable streaming output');
  console.log('  --silent           Suppress logging');
  console.log('');
  console.log('Examples:');
  console.log(`  ${name} 22 node --version           Run with Node 22`);
  console.log(`  ${name} 22,20,18 npm test           Run with multiple versions`);
  console.log(`  ${name} engines node --version      Use version from package.json`);
  console.log(`  ${name} default 20                  Set global default to Node 20`);
  console.log(`  ${name} local 18                    Create .nvmrc with Node 18`);
}

export default (argv: string[], name: string): void => {
  const options = getopts(argv, {
    alias: { range: 'r', desc: 'd', expanded: 'e', streaming: 's', silent: 'si', version: 'v', help: 'h' },
    default: { range: 'major,lts', interactive: true },
    boolean: ['silent', 'desc', 'expanded', 'streaming', 'interactive', 'version', 'help'],
    stopEarly: true,
  });

  if (options.version) {
    console.log(getVersion());
    exit(0);
    return;
  }

  if (options.help) {
    printHelp(name);
    exit(0);
    return;
  }

  // Check if first argument is a subcommand
  const args = options._;
  if (args.length > 0 && isCommand(args[0])) {
    runCommand(args[0], args.slice(1));
    return;
  }

  // define.option('-r, --range [range]', 'range type of major, minor, or patch with filters of lts, even, odd for version string expressions', 'major,even');
  // define.option('-s, --silent', 'suppress logging', false);
  options.sort = options.desc ? -1 : 1;

  if (args.length === 0) {
    console.log(`Missing version expression. Example usage: ${name} version command arg1 arg2`);
    exit(ERROR_CODE);
    return;
  }
  if (args.length === 1) {
    console.log(`Missing command. Example usage: ${name} version command arg1 arg2`);
    exit(ERROR_CODE);
    return;
  }

  options.stdio = 'inherit'; // pass through stdio
  const report = (err?: UseError | Error | null, results?: UseResult[]): void => {
    const useErr = err as UseError | null;
    if (useErr && !useErr.results) {
      console.log(useErr.message);
      exit(ERROR_CODE);
      return;
    }
    if (useErr) results = useErr.results;
    const safeResults = results || [];
    const errors = safeResults.filter((result) => !!result.error);

    if (!options.silent) {
      // deferred: spawn-term's session/formatting helpers are only needed to report run results
      const { createSession, figures, formatArguments } = _require('spawn-term');
      if (!createSession) {
        console.log('\n======================');
        safeResults.forEach((res) => {
          console.log(`${res.error ? figures.cross : figures.tick} ${res.version}${res.error ? ` Error: ${res.error.message}` : ''}`);
        });
        console.log('\n----------------------');
        console.log(`${name} ${formatArguments(args).join(' ')}`);
        console.log(`${figures.tick} ${safeResults.length - errors.length} succeeded`);
        if (errors.length) console.log(`${figures.cross} ${errors.length} failed`);
      }
    }
    exit(err || errors.length ? ERROR_CODE : 0);
  };
  // deferred: index.ts pulls the whole spawn/resolve pipeline. require() cannot load this ESM
  // sibling below Node 20.19 (require(esm)), so the ESM half needs a real dynamic import; the CJS
  // half's sibling is genuine CommonJS, so a plain synchronous require avoids depending on
  // Promise, which isn't global before Node 0.12.
  loadIndex((err, run) => (err || !run ? report(err) : run(args[0], args[1], args.slice(2), options as unknown as UseOptions, report)));
};

type RunFn = (versionExpression: string, command: string, args: string[], options: UseOptions, callback: (err?: UseError | Error, results?: UseResult[]) => void) => void;

function loadIndex(callback: (err: Error | null, run?: RunFn) => void): void {
  if (!isCJS) {
    import('./index.js').then((mod) => callback(null, mod.default || mod)).catch((err) => callback(err instanceof Error ? err : new Error(String(err))));
  } else {
    try {
      const mod = require('./index.js');
      callback(null, mod.default || mod);
    } catch (err) {
      callback(err instanceof Error ? err : new Error(String(err)));
    }
  }
}
