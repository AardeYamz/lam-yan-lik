# lam-yan-lik

林恩力 (Lam Yan Lik) written stroke by stroke, live at https://林恩力.yannislam.org (`xn--tfr143asrf.yannislam.org`). https://cn.yannislam.org redirects here (a Single Redirect in the personal-dns repo); zh.yannislam.org is kept free for a translation. Public, no Cloudflare Access.

| Path | What |
|---|---|
| `src/pages/index.html` | the home page: the name as straight-line strokes, drawn once in per-stroke theme colors, over falling logos |
| `src/falling-logos.js` | the falling logos, after v3's floating-logos (logo pieces come from the pinned `yl-theme.js` via `{{logo}}`) |
| `src/pages/stroke-order.html` | `/stroke-order/`: the large, looping stroke-order animation (no background) |
| `src/name.js` | draws the name from the stroke data, one colored path per stroke, and animates it |
| `src/stroke-data.json` | stroke data for 林, 恩, 力 (hanzi-writer-data 2.0.1) |
| `theme.json`, `tools/theme.js` | the shared theme, pinned and hash-checked; `node tools/theme.js --bump` takes the newest version |
| `tools/build.js` | `node tools/build.js --site` writes `dist/` and stages `site/` (one self-contained HTML file per page) |
| `tools/check.js` | syntax-checks the built pages |
| `tools/stage-previews.sh` | CI: stages `site/` with main and every open PR at `/pr-<number>/` |
| `wrangler.jsonc` | Cloudflare Worker (static assets) on a custom domain |
| `original.html` | the first, unthemed version (uses Hanzi Writer), kept as a backup |

Every open PR is previewed at `https://xn--tfr143asrf.yannislam.org/pr-<number>/` (public, `noindex`; short form `https://cn.yannisl.am/pr-<number>/`, which redirects); the deploy comments the short link on the PR once it is live, and closing the PR removes it. `.github/workflows/sync-prs.yml` merges `main` into every open PR branch after each push to `main` (a conflict is reported on the PR) and then republishes the previews. `tools/stage-previews.sh` builds main and every open PR (each with its own `tools/build.js`) into `site/`.

Every push to `main` builds and deploys through `.github/workflows/deploy.yml`; PRs only build. The repo needs the secrets `CLOUDFLARE_API_TOKEN` (Workers Scripts: Edit, plus DNS: Edit and Zone: Read on yannislam.org for the custom domain) and `CLOUDFLARE_ACCOUNT_ID`.
