// gh pr list ... --jq '... | .number' | node tools/redirects.js > site/_redirects
// A closed or merged PR's preview is gone, so its old link goes to the home page instead of a 404. Only PRs that are not
// open may be given (a redirect is checked before the assets). 302: a browser should not cache a link that may be reopened.
//
// Cloudflare allows 2000 static rules and 100 dynamic ones (a splat), and counts every rule after the first dynamic one
// as dynamic. So the exact links come first, for the newest 1000 PRs, then the deep links (/pull/<n>/*) of the newest 99, then one
// splat rule that sends the old /pr-<n>/... links to /pull/<n>/... (the previews moved there).
const STATIC_PRS = 1000; // two rules each
const SPLAT_PRS = 99;

function redirects(numbers) {
  const newest = [...new Set(numbers)].sort((a, b) => b - a);
  const exact = newest
    .slice(0, STATIC_PRS)
    .flatMap((n) => [`/pull/${n} / 302`, `/pull/${n}/ / 302`]);
  const deep = newest.slice(0, SPLAT_PRS).map((n) => `/pull/${n}/* / 302`);
  if (newest.length === 0) return "";
  return exact
    .concat(deep, ["/pr-* /pull/:splat 302"])
    .map((line) => line + "\n")
    .join("");
}

module.exports = { redirects };

if (require.main === module) {
  const words = require("fs")
    .readFileSync(0, "utf8")
    .split(/\s+/)
    .filter(Boolean);
  const bad = words.find((w) => !/^[1-9]\d*$/.test(w));
  if (bad) {
    console.error(`not a PR number: ${bad}`);
    process.exit(1);
  }
  process.stdout.write(redirects(words.map(Number)));
}
