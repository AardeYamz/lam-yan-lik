#!/usr/bin/env node
// Syntax-checks every inline <script> of every built page in dist/.
const fs = require('fs');
const path = require('path');
const dist = path.join(__dirname, '../dist');
for (const p of ['index.html', 'stroke-order/index.html']) {
  const html = fs.readFileSync(path.join(dist, p), 'utf8');
  let n = 0;
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) { new Function(m[1]); n++; }
  if (!n) throw new Error(p + ': no scripts found');
  console.log(`${p}: ${n} scripts parse`);
}
