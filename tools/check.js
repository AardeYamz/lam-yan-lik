#!/usr/bin/env node
// Checks every built page in dist/: the inlined theme script parses, the React root is there, and every local script
// and stylesheet the page points at exists (scripts must also parse).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const dist = path.join(__dirname, '../dist');
for (const p of ['index.html', 'stroke-order/index.html', 'copy/index.html']) {
  const html = fs.readFileSync(path.join(dist, p), 'utf8');
  let inline = 0, assets = 0;
  for (const [, attrs, code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi)) {
    if (attrs.trim()) continue; // a module or external script: only the plain inline ones are parsed
    new Function(code);
    inline++;
  }
  if (!inline) throw new Error(p + ': no inlined theme script');
  if (!html.includes('id="root"')) throw new Error(p + ': no React root');
  for (const m of html.matchAll(/(?:src|href)="(\.{1,2}\/[^"]+)"/g)) {
    const f = path.join(dist, path.dirname(p), m[1]);
    if (!fs.existsSync(f)) throw new Error(`${p}: ${m[1]} is missing`);
    if (f.endsWith('.js')) execFileSync(process.execPath, ['--check', f]);
    assets++;
  }
  if (!assets) throw new Error(p + ': no built assets referenced');
  console.log(`${p}: ${inline} inline script parses, ${assets} assets present`);
}
