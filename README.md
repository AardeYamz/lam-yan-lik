# lam-yan-lik

林恩力 (Lam Yan Lik) written stroke by stroke, live at https://林恩力.yannislam.org (`xn--tfr143asrf.yannislam.org`). Public, no Cloudflare Access. `cn.yannislam.org` redirects here; `zh.yannislam.org` is kept free for a translation.

- `/`: the name in 3D, with a 2D / 3D toggle (3D by default; the choice is remembered in `localStorage`). 2D is the loose, hand-written name (each character tilted and nudged) looping in per-stroke theme colors.
- `/stroke-order/`: the large looping stroke-order animation, a box behind each character, the Jyutping (林 lam4 · 恩 jan1 · 力 lik6) underneath, and Pause / Resume.
- `/copy/`: the name as selectable text (中文 林恩力, English Lam Yan Lik, Full Yannis Lam), each with a Copy button (it falls back to a hidden textarea where the clipboard API is not allowed).

On narrow screens the name runs downwards, like traditional Chinese writing: in 2D at `max-width: 700px`, in 3D when the stage is taller than it is wide (aspect under 0.8).

## The 3D animation

`src/components/Name3D.jsx` (three.js, lazy-loaded: its chunk of about 570 kB is fetched only when the 3D view is shown) plays one seamless loop:

1. **Writing.** Each stroke is redrawn as a ribbon of tinted glass (transmission, clear coat, iridescence and a reflected studio room) along a smoothed curve through its median. The ribbon lands heavy, swells, thins as the brush lifts, and has rounded ends; a glass bead rides the brush tip. Its weight is the printed outline's area over its length, so the ribbons keep the weight of the type. The brush lifts off between strokes (longer between characters) and nothing joins one stroke to the next.
2. **Meaning.** Each character breaks into 1,700 soft particles that drift into a picture of its meaning, with the word underneath: 林 a forest of conifers swaying in the wind, 恩 grace as a lotus breathing on the water, 力 force as a burst of energy pulsing outwards. The random numbers are seeded, so the pictures look the same on every visit.
3. **Seal.** The three pictures are drawn into the middle, spiral through each other and settle into a seal: the name in a column inside a frame, in the theme's orange (its primary color), filling the screen. The seal lifts away and the writing starts again.

The name sways throughout, one sway per loop, so the loop has no seam. Colors follow the theme and update when it switches mode. Without WebGL the page shows the 2D name instead. Under `prefers-reduced-motion` the 3D view holds still on the finished name with its three words, and the 2D name is shown finished, without animation.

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
| `src/pages/` | one HTML shell per route (`/`, `/stroke-order/`, `/copy/`): the theme header as plain HTML (the theme script fills the logo and toggle, so React must not own them) and a `#root` |
| `src/entries/home.jsx` | the home page: 2D / 3D toggle, the tilted 2D name, links to the other pages |
| `src/entries/stroke-order.jsx` | `/stroke-order/`: the boxed stroke-order animation with Pause |
| `src/entries/copy.jsx` | `/copy/`: the three spellings with Copy buttons |
| `src/components/NameSvg.jsx` | the 2D name: one colored SVG path per stroke, clipped to its outline and revealed by animating a dash along its median |
| `src/components/Name3D.jsx` | the 3D name: glass ribbons, then particles, then the seal (see above) |
| `src/lib/name.js` | stroke list in writing order, timing, and the palette: the theme's name gradient (three colors), then three inks, cycling per stroke |
| `src/lib/hooks.js` | the media-query hook and the palette hook (re-read on `yl-themechange`) |
| `src/stroke-data.json` | stroke outlines and medians for 林, 恩, 力 (hanzi-writer-data 2.0.1) |
| `src/app.css` | page styles on top of the theme |
| `theme.json`, `tools/theme.js` | the shared theme from https://theme.yannislam.org, pinned and SHA-256 checked, cached in `.theme-cache/` |
| `vite.config.mjs`, `package.json` | React 19, Vite and three.js; one input per page, relative asset paths (so `/pr-<number>/` works), the pinned theme inlined into every page's `<head>` |
| `tools/build.js` | the one build command: Vite into `dist/`; `--site` also stages `site/` with a `_headers` file. Runs `npm ci` first when `node_modules` is missing |
| `tools/check.js` | post-build check: the theme script parses, the React root is there, every referenced asset exists (and scripts parse) |
| `tools/stage-previews.sh` | CI: stages main plus every open PR at `/pr-<number>/` (each built with its own `tools/build.js`), `noindex` on previews, and redirects for closed PRs |
| `wrangler.jsonc` | assets-only Worker on the custom domain; `workers.dev` and preview URLs off |
| `.github/workflows/` | `deploy.yml` (build, deploy, preview comments), `sync-prs.yml`, `diagram-lint.yml` |
| `docs/` | [reference](docs/reference.md), [manual deploy](docs/manual-deploy.md), [audit findings](docs/audit-findings-2026-11-09.md) |
| `original.html` | the first, unthemed version (uses Hanzi Writer), kept as a backup; leave it alone |

## Related repos

| Repo | Relationship |
|---|---|
| [yl-theme](https://github.com/AardeYamz/yl-theme) | Publishes the theme `theme.json` pins; its `bump-consumers.yml` opens the bump PRs here (`node tools/theme.js --bump`) |
| [personal-dns](https://github.com/AardeYamz/personal-dns) | The `cn.yannislam.org` redirect and the `*.yannisl.am` redirect behind the short preview links. The `xn--tfr143asrf` record itself is created by the Worker's custom domain |
| [workflows](https://github.com/AardeYamz/workflows) | Reusable workflows called by `diagram-lint.yml` and `sync-prs.yml` (pinned to v1.0.0) |
| [v3.yannislam.org](https://github.com/AardeYamz/v3.yannislam.org) | Source of https://yannislam.org, which the logo in every page's header links to |

## Build and develop

```
npm run dev                          # serve src/pages with hot reload
npm run build                        # node tools/build.js --site: dist/ and site/ (runs npm ci if needed)
npm run check                        # node tools/check.js on dist/
node tools/theme.js --bump           # pin the newest theme, then rebuild and commit theme.json
PREVIEW_PRS="5 7" bash tools/stage-previews.sh   # stage main plus the given PRs locally (needs gh)
node ../workflows/mermaid-lint/lint.mjs          # lint the diagrams (workflows repo cloned next to this one)
```

- Edit `src/`, never `dist/` or `site/` (both git-ignored and rebuilt).
- After changing `Name3D.jsx`, look at the home page in a browser (`npm run dev`): a shader error only shows there, not in the build.
- Change the theme itself in yl-theme; here, only bump the pin.

## PR previews and short links

Every open PR is published at `https://xn--tfr143asrf.yannislam.org/pr-<number>/` (public, but sent with `X-Robots-Tag: noindex, nofollow`). Once the deploy is live, the bot comments the short link `https://cn.yannisl.am/pr-<number>/` on the PR with the commit it deployed, and edits that comment on later deploys. A PR that does not build gets a "No preview available" comment instead, and the others still deploy. Closing or merging a PR removes its preview, and its old link redirects (302) to the home page.

After each push to `main`, `sync-prs.yml` merges `main` into every open PR that is behind it (a PR that conflicts is left alone and gets a comment) and, if it updated any, dispatches `deploy.yml` on `main` to republish the previews.

## Deploy and secrets

One Worker serves main and every preview, and a deploy replaces all its assets. So `.github/workflows/deploy.yml` runs on every push to `main`, every PR opened, updated, reopened or closed, and on manual dispatch: it builds and checks the triggering commit, then stages main plus every open PR into `site/` and deploys it with wrangler 4. A Dependabot PR's own run only builds (Dependabot gets no secrets); its preview goes up with the next deploy. Every response carries `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff` and `Cache-Control: no-cache`.

The repo needs two secrets:

- `CLOUDFLARE_API_TOKEN`: Workers Scripts: Edit, plus DNS: Edit and Zone: Read on yannislam.org for the custom domain.
- `CLOUDFLARE_ACCOUNT_ID`.

Jobs run on `ubuntu-26.04` unless the repo variable `RUNNER` names another runner. When Actions cannot run, deploy by hand: see [docs/manual-deploy.md](docs/manual-deploy.md) (it also covers rollback).
