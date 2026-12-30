// remove NODE_OPTIONS to not interfere with tests
delete process.env.NODE_OPTIONS;

import assert from 'assert';
import spawn from 'cross-spawn-cb';
import path from 'path';
import url from 'url';
import { CACHE_PATH } from '../lib/constants.ts';
import getLines from '../lib/get-lines.ts';

const __dirname = path.dirname(typeof __filename !== 'undefined' ? __filename : url.fileURLToPath(import.meta.url));
const CLI = path.join(__dirname, '..', '..', 'bin', 'cli.js');
const isWindows = process.platform === 'win32' || /^(msys|cygwin)$/.test(process.env.OSTYPE ?? '');
const NODE = isWindows ? 'node.exe' : 'node';
const OPTIONS = { encoding: 'utf8' as BufferEncoding, env: { ...process.env, NVU_HOME: path.join(__dirname, '..', '..', '.tmp', 'default-range') } };
const RUN = ['--cachePath', CACHE_PATH, '--silent', '--expanded', '>=22', NODE, '--version'];

describe('default range', () => {
  it('without --range resolves the same versions as --range major,lts', (done) => {
    spawn(CLI, RUN, OPTIONS, (err, byDefault) => {
      if (err) return done(err);
      spawn(CLI, ['--range', 'major,lts', ...RUN], OPTIONS, (err2, explicit) => {
        if (err2) return done(err2);
        const expected = getLines(explicit?.stdout ?? '');
        assert.ok(expected.length > 0);
        assert.deepEqual(getLines(byDefault?.stdout ?? ''), expected);
        done();
      });
    });
  });
});
