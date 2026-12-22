#!/usr/bin/env node
// Builds the React pages (src/pages/, src/entries/) with Vite, the pinned theme inlined into every page.
//
//   node tools/build.js            writes dist/ (index.html, stroke-order/index.html, copy/index.html, assets/)
//   node tools/build.js --site     also stages site/ (what the Worker uploads) with a _headers file
//
// The theme files come from tools/theme.js (pinned in theme.json, SHA-256 checked); vite.config.mjs inlines them.
// Installs the npm packages first when they are missing, so the previews (tools/stage-previews.sh runs this file in a
// bare checkout of every open PR) build without a separate install step.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const PAGES = ['index.html', 'stroke-order/index.html', 'copy/index.html', '404.html'];

if (!fs.existsSync(path.join(root, 'node_modules/vite'))) execSync('npm ci --no-audit --no-fund', { cwd: root, stdio: 'inherit' });

(async () => {
  const { build } = await import('vite');
  await build({ configFile: path.join(root, 'vite.config.mjs'), logLevel: 'warn' });
  const dist = path.join(root, 'dist');
  // The stroke data's licence has to travel with every copy of it, the site included (NOTICE.md).
  fs.cpSync(path.join(root, 'licenses'), path.join(dist, 'licenses'), { recursive: true });
  fs.copyFileSync(path.join(root, 'NOTICE.md'), path.join(dist, 'licenses/NOTICE.md'));
  fs.copyFileSync(path.join(root, 'LICENSE'), path.join(dist, 'licenses/LICENSE'));
  for (const p of PAGES) {
    if (!fs.existsSync(path.join(dist, p))) throw new Error('dist/' + p + ' was not built');
    console.log(`dist/${p} ${fs.statSync(path.join(dist, p)).size} bytes`);
  }
  if (process.argv.includes('--site')) {
    const site = path.join(root, 'site');
    fs.rmSync(site, { recursive: true, force: true });
    fs.cpSync(dist, site, { recursive: true });
    fs.writeFileSync(path.join(site, '_headers'), '/*\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n  Cache-Control: no-cache\n');
    console.log('staged site/');
  }
})().catch(e => { console.error(e); process.exit(1); });
