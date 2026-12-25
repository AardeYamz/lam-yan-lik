#!/usr/bin/env node
// Builds the React pages (src/pages/, src/entries/) with Vite, the pinned theme inlined into every page.
//
//   node tools/build.js            writes dist/ (index.html, stroke-order/index.html, copy/index.html, assets/)
//   node tools/build.js --site     also stages site/ (what the Worker uploads) with a _headers file
//
// The theme files come from tools/theme.js (pinned in theme.json, SHA-256 checked); vite.config.mjs inlines them.
// Installs the npm packages first when they are missing, so the previews (tools/stage-previews.sh runs this file in a
// bare checkout of every open PR) build without a separate install step.
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const crypto = require("crypto");

const root = path.resolve(__dirname, "..");
const PAGES = [
  "index.html",
  "stroke-order/index.html",
  "copy/index.html",
  "404.html",
];

// The Content-Security-Policy hashes the inline <script> and <style> blocks of the built pages (the theme, which is the
// same on every page), so the policy allows exactly those. Everything else the pages load is same-origin or the theme host.
// Cloudflare injects its Web Analytics beacon at the edge, so it is in no build: its hosts are allowed by name.
function cspFor(dist) {
  const scripts = new Set(),
    styles = new Set();
  const hash = (code) =>
    "'sha256-" +
    crypto.createHash("sha256").update(code, "utf8").digest("base64") +
    "'";
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (entry.name.endsWith(".html")) {
        const html = fs.readFileSync(file, "utf8");
        for (const [, code] of html.matchAll(/<script>([\s\S]*?)<\/script>/gi))
          scripts.add(hash(code));
        for (const [, css] of html.matchAll(/<style>([\s\S]*?)<\/style>/gi))
          styles.add(hash(css));
      }
    }
  };
  walk(dist);
  return [
    "default-src 'none'",
    [
      "script-src 'self' https://static.cloudflareinsights.com",
      ...scripts,
    ].join(" "),
    ["style-src 'self'", ...styles].join(" "),
    "img-src 'self' data: https://theme.yannislam.org",
    "connect-src 'self' https://cloudflareinsights.com",
    "font-src 'self'",
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
  ].join("; ");
}

if (!fs.existsSync(path.join(root, "node_modules/vite")))
  execSync("npm ci --no-audit --no-fund", { cwd: root, stdio: "inherit" });

(async () => {
  const { build } = await import("vite");
  await build({
    configFile: path.join(root, "vite.config.mjs"),
    logLevel: "warn",
  });
  const dist = path.join(root, "dist");
  // The stroke data's licence has to travel with every copy of it, the site included (NOTICE.md).
  fs.cpSync(path.join(root, "licenses"), path.join(dist, "licenses"), {
    recursive: true,
  });
  fs.copyFileSync(
    path.join(root, "NOTICE.md"),
    path.join(dist, "licenses/NOTICE.md"),
  );
  fs.copyFileSync(
    path.join(root, "LICENSE"),
    path.join(dist, "licenses/LICENSE"),
  );
  for (const p of PAGES) {
    if (!fs.existsSync(path.join(dist, p)))
      throw new Error("dist/" + p + " was not built");
    console.log(`dist/${p} ${fs.statSync(path.join(dist, p)).size} bytes`);
  }
  if (process.argv.includes("--site")) {
    const site = path.join(root, "site");
    fs.rmSync(site, { recursive: true, force: true });
    fs.cpSync(dist, site, { recursive: true });
    const headers = [
      "Referrer-Policy: no-referrer",
      "X-Content-Type-Options: nosniff",
      "Cache-Control: no-cache",
      "Strict-Transport-Security: max-age=63072000",
      "X-Frame-Options: DENY",
      "Cross-Origin-Opener-Policy: same-origin",
      "Cross-Origin-Resource-Policy: same-origin",
      "Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()",
      "Content-Security-Policy: " + cspFor(site),
    ];
    fs.writeFileSync(
      path.join(site, "_headers"),
      "/*\n" + headers.map((h) => "  " + h + "\n").join(""),
    );
    console.log("staged site/");
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
