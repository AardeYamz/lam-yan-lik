#!/usr/bin/env node
// The shared theme (yl-theme.css, yl-theme.js), fetched at the version pinned in theme.json.
//
//   node tools/theme.js          fetch what is missing or wrong into .theme-cache/ (the build does this itself when needed)
//   node tools/theme.js --bump   pin the newest published version and rewrite theme.json
//
// Files come from the yl-theme project's Vercel deployment and must match their SHA-256 in theme.json, so a changed or
// corrupted file fails the build instead of shipping. yl-fonts.css is licensed and not published: it stays in src/css/.
// tools/build.ps1 does the same fetch in PowerShell; keep the two in step.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const BASE = 'https://theme.yannislam.org';
const PIN = path.join(root, 'theme.json');
const CACHE = path.join(root, '.theme-cache');
const FILES = ['yl-theme.css', 'yl-theme.js'];
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
const pin = () => JSON.parse(fs.readFileSync(PIN, 'utf8'));
const cached = name => { const { version } = pin(); return path.join(CACHE, version, name); };
const ok = name => { const f = cached(name); return fs.existsSync(f) && sha256(fs.readFileSync(f)) === pin().files[name]; };

// Text of a pinned theme file for the (synchronous) build; fetches in a child process when the cache is missing or wrong.
function themeText(name) {
  if (!FILES.includes(name)) throw new Error('manifest: unknown theme file ' + name);
  if (!ok(name)) execFileSync(process.execPath, [__filename], { stdio: 'inherit' });
  if (!ok(name)) throw new Error(name + ' does not match its hash in theme.json');
  return fs.readFileSync(cached(name), 'utf8');
}
exports.themeText = themeText;

async function get(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ': ' + res.status);
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  if (process.argv.includes('--bump')) {
    const versions = JSON.parse((await get(BASE + '/versions.json')).toString());
    const latest = Object.keys(versions).sort().pop(); // v + UTC timestamp sorts as text
    const pinned = {};
    for (const name of FILES) { // pin only what is actually served: download each file and compare it with the published hash
      const hash = sha256(await get(`${BASE}/${latest}/${name}`));
      if (hash !== versions[latest][name]) throw new Error(`${name} at ${latest} does not match its hash in versions.json; theme.json left unchanged`);
      pinned[name] = hash;
    }
    fs.writeFileSync(PIN, JSON.stringify({ version: latest, files: pinned }, null, 2) + '\n');
    return console.log('pinned ' + latest);
  }
  const { version, files } = pin();
  for (const name of FILES) {
    if (ok(name)) continue;
    const data = await get(`${BASE}/${version}/${name}`);
    if (sha256(data) !== files[name]) throw new Error(`${name} at ${version} does not match its hash in theme.json; refusing to use it`);
    fs.mkdirSync(path.dirname(cached(name)), { recursive: true });
    fs.writeFileSync(cached(name), data);
    console.log(`fetched ${name} (${version})`);
  }
}
if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
