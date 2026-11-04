# lam-yan-lik

Stroke-order animation of 林恩力 (Lam Yan Lik), live at https://林恩力.yannislam.org (`xn--tfr143asrf.yannislam.org`). Public, no Cloudflare Access.

| Path | What |
|---|---|
| `src/index.template.html` | the page; `{{theme:…}}` and `{{file:…}}` markers are filled in by the build |
| `src/vendor/hanzi-writer.min.js` | Hanzi Writer 3.7.3 |
| `src/stroke-data.json` | stroke data for 林, 恩, 力 (hanzi-writer-data 2.0.1) |
| `theme.json`, `tools/theme.js` | the shared theme, pinned and hash-checked; `node tools/theme.js --bump` takes the newest version |
| `tools/build.js` | `node tools/build.js --site` writes `dist/index.html` and stages `site/` |
| `tools/check.js` | syntax-checks the built page |
| `wrangler.jsonc` | Cloudflare Worker (static assets) on a custom domain |
| `original.html` | the first, unthemed version, kept as a backup |

Every push to `main` builds and deploys through `.github/workflows/deploy.yml`; PRs only build. The repo needs the secrets `CLOUDFLARE_API_TOKEN` (Workers Scripts: Edit, plus DNS: Edit and Zone: Read on yannislam.org for the custom domain) and `CLOUDFLARE_ACCOUNT_ID`.
