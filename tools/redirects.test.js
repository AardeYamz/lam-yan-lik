// node --test tools/redirects.test.js: the closed-PR redirects stay within Cloudflare's limits.
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { spawnSync } = require('child_process');
const { redirects } = require('./redirects.js');

const rules = numbers => redirects(numbers).split('\n').filter(Boolean);
// How Cloudflare counts them: from the first rule with a splat or placeholder on, every rule is dynamic.
const dynamic = lines => {
  const first = lines.findIndex(l => /[*:]/.test(l.split(' ')[0]));
  return first < 0 ? 0 : lines.length - first;
};
const range = n => Array.from({ length: n }, (_, i) => i + 1);

test('every closed PR gets its exact and deep links', () => {
  assert.deepStrictEqual(rules([2, 1]),
    ['/pr-2 / 302', '/pr-2/ / 302', '/pr-1 / 302', '/pr-1/ / 302', '/pr-2/* / 302', '/pr-1/* / 302']);
  assert.strictEqual(redirects([]), '');
});

test('stays within 100 dynamic and 2000 static rules however many PRs are closed', () => {
  for (const count of [51, 101, 1500]) {
    const lines = rules(range(count));
    assert.strictEqual(dynamic(lines), Math.min(count, 100));
    assert.ok(lines.length - dynamic(lines) <= 2000);
    assert.ok(lines.includes(`/pr-${count}/* / 302`)); // the newest keep their deep links
  }
});

test('refuses input that is not PR numbers', () => {
  const run = spawnSync(process.execPath, [path.join(__dirname, 'redirects.js')], { input: '1\nabc\n', encoding: 'utf8' });
  assert.strictEqual(run.status, 1);
  assert.strictEqual(run.stdout, '');
});
