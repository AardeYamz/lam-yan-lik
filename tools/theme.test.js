// tools/theme.js: only the pinned fetcher is ever run. The fetcher's own tests are in infra-workflows.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

test("refuses a fetcher that does not match its pinned hash, and writes nothing", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "theme-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, "tools"));
  fs.copyFileSync(
    path.join(__dirname, "theme.js"),
    path.join(dir, "tools", "theme.js"),
  );
  const { load } = require(path.join(dir, "tools", "theme.js"));
  await assert.rejects(
    load(async () => new Response("process.exit(0)")),
    /refusing to run it/,
  );
  assert.ok(!fs.existsSync(path.join(dir, ".theme-cache")));
});
