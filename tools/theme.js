#!/usr/bin/env node
// The shared theme (yl-theme.css, yl-theme.js) pinned in theme.json. The fetcher is shared: infra-workflows
// theme-fetch/theme.js, downloaded at the commit below, checked against its SHA-256 and cached in .theme-cache/.
//
//   node tools/theme.js          fetch what is missing or wrong (the build does this itself when needed)
//   node tools/theme.js --bump   pin the newest published version and rewrite theme.json
//
// To update the fetcher, change FETCHER_REF and FETCHER_SHA256 together.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");

const FETCHER_REF = "fe5c798c4efd86854922ec8bb2e1b795c9b48753";
const FETCHER_SHA256 =
  "7574ad0358d4ee4ded212e1af50479163bc0343d4ebaef2e8ddaa43919c396f6";
const URL_ = `https://raw.githubusercontent.com/AardeYamz/infra-workflows/${FETCHER_REF}/theme-fetch/theme.js`;
const root = path.resolve(__dirname, "..");
const fetcher = path.join(root, ".theme-cache", `fetcher-${FETCHER_REF}.cjs`);
const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
const matches = (file, hash) =>
  fs.existsSync(file) && sha256(fs.readFileSync(file)) === hash;

// Downloads the fetcher if needed; code that does not match FETCHER_SHA256 is never written or run.
async function load(fetchImpl = fetch) {
  if (!matches(fetcher, FETCHER_SHA256)) {
    const res = await fetchImpl(URL_);
    if (!res.ok) throw new Error(`${URL_}: ${res.status}`);
    const code = Buffer.from(await res.arrayBuffer());
    if (sha256(code) !== FETCHER_SHA256)
      throw new Error(
        "the theme fetcher does not match FETCHER_SHA256; refusing to run it",
      );
    fs.mkdirSync(path.dirname(fetcher), { recursive: true });
    fs.writeFileSync(fetcher, code);
  }
  return require(fetcher);
}

// Text of a pinned theme file for the (synchronous) build; fetches in a child process when the cache is missing or wrong.
function themeText(name) {
  const { version, files } = JSON.parse(
    fs.readFileSync(path.join(root, "theme.json"), "utf8"),
  );
  if (!Object.hasOwn(files, name))
    throw new Error("manifest: unknown theme file " + name);
  const file = path.join(root, ".theme-cache", version, name);
  if (!matches(file, files[name]))
    execFileSync(process.execPath, [__filename], { stdio: "inherit" });
  if (!matches(file, files[name]))
    throw new Error(name + " does not match its hash in theme.json");
  return fs.readFileSync(file, "utf8");
}

async function main() {
  const theme = await load();
  if (process.argv.includes("--bump"))
    return console.log("pinned " + (await theme.bump({ dir: root })));
  const { version, fetched } = await theme.fetchPinned({ dir: root });
  for (const name of fetched) console.log(`fetched ${name} (${version})`);
}

module.exports = { themeText, load };
if (require.main === module)
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
