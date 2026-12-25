// One HTML page per route in src/pages/, each mounting its React entry from src/entries/.
// The pinned theme (theme.json, SHA-256 checked by tools/theme.js) is inlined into every page's <head>, script first so
// the theme mode is set before the first paint.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const { themeText } = createRequire(import.meta.url)("./tools/theme.js");
const at = (p) => fileURLToPath(new URL(p, import.meta.url));

// The favicons come from the same pinned version as the theme, so a bump moves them too.
const { version } = JSON.parse(readFileSync(at("./theme.json"), "utf8"));
const icon = (rel, file, extra) => ({
  tag: "link",
  attrs: {
    rel,
    href: `https://theme.yannislam.org/${version}/${file}`,
    ...extra,
  },
  injectTo: "head",
});

// The 404 page is served at any depth (/a/b/c), where the relative asset paths of `base` would miss.
const rootPaths404 = {
  name: "404-root-paths",
  transformIndexHtml: {
    order: "post",
    handler: (html, ctx) =>
      ctx.filename.endsWith("404.html")
        ? html.replace(/(href|src)="\.\/assets\//g, '$1="/assets/')
        : html,
  },
};

const theme = {
  name: "yl-theme",
  transformIndexHtml: {
    order: "post",
    handler: () => [
      {
        tag: "script",
        children: themeText("yl-theme.js").replace(/<\/script/gi, "<\\/script"),
        injectTo: "head-prepend",
      },
      {
        tag: "style",
        children: themeText("yl-theme.css"),
        injectTo: "head-prepend",
      },
      icon("icon", "favicon.svg", { type: "image/svg+xml" }),
      icon("icon", "favicon.ico", { sizes: "48x48" }),
      icon("apple-touch-icon", "apple-touch-icon.png"),
    ],
  },
};

export default defineConfig({
  root: at("./src/pages"),
  base: "./", // relative, so the same build also works under /pr-<number>/
  plugins: [react(), theme, rootPaths404],
  build: {
    outDir: at("./dist"),
    emptyOutDir: true,
    license: { fileName: "licenses/dependencies.md" }, // notices of the bundled packages
    chunkSizeWarningLimit: 700, // three.js (about 570 kB, 145 kB gzipped) is its own chunk, loaded only for the 3D view
    rolldownOptions: {
      input: {
        index: at("./src/pages/index.html"),
        "stroke-order": at("./src/pages/stroke-order/index.html"),
        copy: at("./src/pages/copy/index.html"),
        404: at("./src/pages/404.html"),
      },
    },
  },
});
