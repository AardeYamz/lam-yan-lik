# lam-yan-lik

林恩力 (Lam Yan Lik) written stroke by stroke, live at https://林恩力.yannislam.org (`xn--tfr143asrf.yannislam.org`). Public, no Cloudflare Access. `cn.yannislam.org` redirects here; `zh.yannislam.org` is kept free for a translation.

- `/`: the name in 3D (written, then turning into forest, grace and force), with a 2D / 3D toggle; 2D is the hand-written name looping in per-stroke theme colors.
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
    vite --> site["site/<br/>main + pr-N previews"]
    site --> worker["Cloudflare Worker<br/>static assets, custom domain"]
```

Where the architecture is: the table below.

| Path | What |
|---|---|
| `src/pages/`, `src/entries/` | one HTML shell and one React entry per route |
| `src/components/` | `NameSvg.jsx` (2D, dash-animated strokes) and `Name3D.jsx` (three.js glass ribbons, then particles, then a red seal) |
| `src/lib/`, `src/stroke-data.json` | stroke list, timing, palette, hooks; data for 林 恩 力 |
| `theme.json`, `tools/theme.js` | the shared theme, pinned and hash-checked |
| `tools/build.js`, `tools/check.js` | `npm run build` (Vite into `dist/`, stages `site/`) and a post-build check |
| `tools/stage-previews.sh` | CI: main plus every open PR at `/pr-<number>/` |
| `wrangler.jsonc` | Worker (static assets) on the custom domain |
| `docs/` | [manual deploy](docs/manual-deploy.md), audit findings |

## Related repos

| Repo | Relationship |
|---|---|
| [yl-theme](https://github.com/AardeYamz/yl-theme) | The pinned theme |
| [personal-dns](https://github.com/AardeYamz/personal-dns) | Owns the domain and the `cn.` redirect |
| [workflows](https://github.com/AardeYamz/workflows) | Shared CI (diagram lint, PR sync) |
| [v3.yannislam.org](https://github.com/AardeYamz/v3.yannislam.org) | The main site this name belongs to |

## Develop and deploy

`npm run dev` serves with hot reload; `npm run build` builds. Every open PR is previewed at `https://xn--tfr143asrf.yannislam.org/pr-<number>/` (public, `noindex`); pushes to `main` deploy through `.github/workflows/deploy.yml`. Needs the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. When Actions can't run, see [docs/manual-deploy.md](docs/manual-deploy.md).
