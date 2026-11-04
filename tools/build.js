#!/usr/bin/env node
// Builds the pages in src/pages/ into one self-contained HTML file each, with the {{theme:…}}, {{file:…}} and {{logo}} markers filled in.
//
//   node tools/build.js            writes dist/index.html and dist/stroke-order/index.html
//   node tools/build.js --site     also stages site/ (what the Worker uploads) with a _headers file
//
// The theme files come from tools/theme.js (pinned in theme.json, SHA-256 checked).
const fs = require('fs');
const path = require('path');
const { themeText } = require('./theme');

const root = path.resolve(__dirname, '..');
// source page -> output path
const PAGES = { 'index.html': 'index.html', 'stroke-order.html': 'stroke-order/index.html' };

// The logo's pieces ([fill, points] per polygon) as a JS array literal, taken from the pinned yl-theme.js so the falling logos match the theme.
const logoPieces = () => {
  const m = themeText('yl-theme.js').match(/var LOGO = (\[\[[\s\S]*?\]\])\s*,/);
  if (!m) throw new Error('LOGO not found in yl-theme.js');
  return m[1];
};

const fill = src => src.replace(/\/\*\{\{logo\}\}\*\//g, logoPieces).replace(/\/\*\{\{(theme|file):([^}]+)\}\}\*\//g, (_, kind, name) => {
  const text = kind === 'theme' ? themeText(name) : fs.readFileSync(path.join(root, name), 'utf8').trim();
  return text.replace(/<\/script/gi, '<\\/script');
});

const out = {};
for (const [src, dest] of Object.entries(PAGES)) {
  const html = fill(fs.readFileSync(path.join(root, 'src/pages', src), 'utf8'));
  if (/\{\{(theme|file):/.test(html)) throw new Error(src + ': unfilled marker');
  out[dest] = html;
}

function write(base) {
  fs.rmSync(base, { recursive: true, force: true });
  for (const [dest, html] of Object.entries(out)) {
    fs.mkdirSync(path.dirname(path.join(base, dest)), { recursive: true });
    fs.writeFileSync(path.join(base, dest), html);
    console.log(`${path.relative(root, path.join(base, dest))} ${html.length} bytes`);
  }
}
write(path.join(root, 'dist'));
if (process.argv.includes('--site')) {
  write(path.join(root, 'site'));
  fs.writeFileSync(path.join(root, 'site/_headers'), '/*\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n  Cache-Control: no-cache\n');
}
