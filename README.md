# lam-yan-lik

林恩力 (Lam Yan Lik) written stroke by stroke, live at https://林恩力.yannislam.org (`xn--tfr143asrf.yannislam.org`). Public, no Cloudflare Access. `cn.yannislam.org` redirects here; `zh.yannislam.org` is kept free for a translation.

- `/`: the name in 3D (written, then turning into forest, grace and force, then a seal in the theme's orange), with a 2D / 3D toggle; 2D is the hand-written name looping in per-stroke theme colors.
- `/stroke-order/`: the large looping stroke-order animation, with Pause.
- `/copy/`: the name as selectable text (中文, Lam Yan Lik, Yannis Lam) with Copy buttons.

## Architecture

```mermaid
flowchart LR
    stroke["stroke-data.json<br/>hanzi-writer-data"] --> lib["src/lib/<br/>name.js, hooks.js"]
    lib --> svg["NameSvg.jsx<br/>2D"] & three["Name3D.jsx<br/>three.js, lazy"]
    svg & three --> entries["src/entries/<br/>home, stroke-order, copy"]
    pages["src/pages/<br/>HTML shell per route"] --> vite["Vite build<br/>tools/build.js"]
    entries --> vite
    theme["theme.json<br/>pinned yl-theme"] --> vite
    vite --> site["site/<br/>main + pr-N previews<br/>tools/stage-previews.sh"]
    site --> worker["Cloudflare Worker<br/>static assets, custom domain"]
```

The architecture lives in these files; [docs/reference.md](docs/reference.md) describes each one in more detail.

| Path | What |
|---|---|
| `src/pages/`, `src/entries/` | one HTML shell and one React entry per route; the theme header stays outside React |
| `src/components/` | `NameSvg.jsx` (2D, dash-animated strokes) and `Name3D.jsx` (three.js glass ribbons, then particles, then the seal) |
| `src/lib/`, `src/stroke-data.json`, `src/app.css` | stroke list, timing, palette and hooks; stroke data for 林 恩 力; page styles |
| `vite.config.mjs` | one input per page, relative asset paths (so `/pr-<number>/` works), the pinned theme inlined into every page |
| `theme.json`, `tools/theme.js` | the shared theme from https://theme.yannislam.org, pinned and SHA-256 checked |
| `tools/build.js`, `tools/check.js` | the one build command (Vite into `dist/`, `--site` stages `site/` with `_headers`) and the post-build check |
| `tools/stage-previews.sh` | CI: main plus every open PR at `/pr-<number>/`, `noindex`, and redirects for closed PRs |
| `wrangler.jsonc` | assets-only Worker on the custom domain; `workers.dev` and preview URLs off |
| `.github/workflows/` | `deploy.yml` (build, deploy, preview comments), `sync-prs.yml`, `diagram-lint.yml` |
| `docs/` | [reference](docs/reference.md), [manual deploy](docs/manual-deploy.md), [audit findings](docs/audit-findings-2026-11-09.md) |
| `original.html` | the first, unthemed version, kept as a backup |

## Related repos

| Repo | Relationship |
|---|---|
| [yl-theme](https://github.com/AardeYamz/yl-theme) | Publishes the theme `theme.json` pins; its `bump-consumers.yml` opens the bump PRs here (`node tools/theme.js --bump`) |
| [personal-dns](https://github.com/AardeYamz/personal-dns) | The `cn.yannislam.org` redirect and the `*.yannisl.am` redirect behind the short preview links. The `xn--tfr143asrf` record itself is created by the Worker's custom domain |
| [workflows](https://github.com/AardeYamz/workflows) | Reusable workflows called by `diagram-lint.yml` and `sync-prs.yml` (pinned to v1.0.0) |
| [v3.yannislam.org](https://github.com/AardeYamz/v3.yannislam.org) | Source of https://yannislam.org, which the logo in every page's header links to |

## Commands

```
npm run dev                          # serve src/pages with hot reload
npm run build                        # node tools/build.js --site: dist/ and site/ (runs npm ci if needed)
npm run check                        # node tools/check.js on dist/
node tools/theme.js --bump           # pin the newest theme, then rebuild and commit theme.json
PREVIEW_PRS="5 7" bash tools/stage-previews.sh   # stage main plus the given PRs locally (needs gh)
node ../workflows/mermaid-lint/lint.mjs          # lint the diagrams (workflows repo cloned next to this one)
```

## Deploy

Every push to `main` and every PR event runs `.github/workflows/deploy.yml`, which builds main plus every open PR and deploys them together. Each open PR is previewed at `https://xn--tfr143asrf.yannislam.org/pr-<number>/` (public, `noindex`); the deploy comments the short link `https://cn.yannisl.am/pr-<number>/` on the PR once it is live, and closing the PR removes it. After each push to `main`, `sync-prs.yml` merges `main` into every open PR that is behind it and, if it updated any, redeploys. Needs the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. When Actions can't run, see [docs/manual-deploy.md](docs/manual-deploy.md).
