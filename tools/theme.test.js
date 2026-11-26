// node --test tools/theme.test.js: --bump pins a version only when the served files match versions.json.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const BEFORE = '{"version":"v1","files":{}}\n';

// Runs a copy of theme.js against a stubbed theme server whose versions.json publishes `jsHash` for yl-theme.js.
function bump(jsHash) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'theme-'));
  fs.mkdirSync(path.join(dir, 'tools'));
  fs.copyFileSync(path.join(__dirname, 'theme.js'), path.join(dir, 'tools', 'theme.js'));
  fs.writeFileSync(path.join(dir, 'theme.json'), BEFORE);
  const versions = { v2: { 'yl-theme.css': sha256('css'), 'yl-theme.js': jsHash } };
  fs.writeFileSync(path.join(dir, 'stub.js'), `global.fetch = async url => new Response(
    url.endsWith('versions.json') ? ${JSON.stringify(JSON.stringify(versions))} : url.endsWith('.css') ? 'css' : 'js');`);
  const run = spawnSync(process.execPath, ['-r', path.join(dir, 'stub.js'), path.join(dir, 'tools', 'theme.js'), '--bump'], { encoding: 'utf8' });
  const pin = fs.readFileSync(path.join(dir, 'theme.json'), 'utf8');
  fs.rmSync(dir, { recursive: true, force: true });
  return { ...run, pin };
}

test('pins the newest version when the files match', () => {
  const r = bump(sha256('js'));
  assert.strictEqual(r.status, 0, r.stderr);
  assert.deepStrictEqual(JSON.parse(r.pin), { version: 'v2', files: { 'yl-theme.css': sha256('css'), 'yl-theme.js': sha256('js') } });
});

test('refuses a wrong published hash and leaves theme.json unchanged', () => {
  const r = bump(sha256('something else'));
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /yl-theme\.js at v2 does not match/);
  assert.strictEqual(r.pin, BEFORE);
});
