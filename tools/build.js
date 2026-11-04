#!/usr/bin/env node
// Builds the one-file page: src/index.template.html with its {{theme:…}} and {{file:…}} markers filled in.
//
//   node tools/build.js            writes dist/index.html
//   node tools/build.js --site     also stages site/index.html (what the Worker uploads) with a _headers file
//
// The theme files come from tools/theme.js (pinned in theme.json, SHA-256 checked).
const fs = require('fs');
const path = require('path');
const { themeText } = require('./theme');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'src/index.template.html'), 'utf8')
  .replace(/\/\*\{\{(theme|file):([^}]+)\}\}\*\//g, (_, kind, name) => {
    const text = kind === 'theme' ? themeText(name) : fs.readFileSync(path.join(root, name), 'utf8').trim();
    return text.replace(/<\/script/gi, '<\/script');
  });
if (/\{\{(theme|file):/.test(html)) throw new Error('unfilled marker in the template');

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/index.html'), html);
console.log(`dist/index.html ${html.length} bytes`);

if (process.argv.includes('--site')) {
  const site = path.join(root, 'site');
  fs.rmSync(site, { recursive: true, force: true });
  fs.mkdirSync(site, { recursive: true });
  fs.writeFileSync(path.join(site, 'index.html'), html);
  fs.writeFileSync(path.join(site, '_headers'), '/*\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n  Cache-Control: no-cache\n');
  console.log('site/ staged');
}
