#!/usr/bin/env node
// Syntax-checks every inline <script> of dist/index.html.
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../dist/index.html'), 'utf8');
let n = 0;
for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) { new Function(m[1]); n++; }
if (!n) throw new Error('no scripts found');
console.log(`${n} scripts parse`);
