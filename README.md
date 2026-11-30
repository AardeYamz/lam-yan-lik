# lam-yan-lik

[![CI](https://github.com/AardeYamz/lam-yan-lik/actions/workflows/ci.yml/badge.svg)](https://github.com/AardeYamz/lam-yan-lik/actions/workflows/ci.yml)
[![Build and deploy](https://github.com/AardeYamz/lam-yan-lik/actions/workflows/deploy.yml/badge.svg)](https://github.com/AardeYamz/lam-yan-lik/actions/workflows/deploy.yml)
[![React](https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-9135FF?logo=vite&logoColor=white)](https://vite.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-000000?logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-F38020?logo=cloudflareworkers&logoColor=white)](https://workers.cloudflare.com/)

林恩力 (Lam Yan Lik) written stroke by stroke, live at https://林恩力.yannislam.org (`xn--tfr143asrf.yannislam.org`). https://cn.yannislam.org redirects here (a Single Redirect in the infra-dns repo); zh.yannislam.org is kept free for a translation. Public, no Cloudflare Access.

| Path | What |
|---|---|
| `src/pages/` | one HTML shell per route (`/`, `/stroke-order/`, `/copy/`): the theme header as plain HTML, and a `#root` its React entry mounts into |
| `src/entries/home.jsx` | the home page: the name in 3D (written, then turning into forest, grace and force), with a 2D / 3D toggle (remembered in `localStorage`); 2D is the loose, hand-written name looping in per-stroke theme colors. three.js is loaded only for the 3D view |
| `src/entries/stroke-order.jsx` | `/stroke-order/`: the large, looping stroke-order animation, with Pause |
| `src/entries/copy.jsx` | `/copy/`: the name as selectable text (中文, Lam Yan Lik, Yannis Lam), each with a Copy button |
| `src/components/NameSvg.jsx` | the 2D name: one colored SVG path per stroke, revealed by animating a dash along its median |
| `src/components/Name3D.jsx` | the 3D name (three.js). The name is written stroke by stroke: each stroke a ribbon of tinted glass (transmission, clear coat and a reflected studio room) along a smoothed median, with the brush lifting between strokes (nothing joins them). Then each character breaks into particles that form its meaning (林 a forest, 恩 grace as a lotus, 力 force as a burst), with the word under it. The three pictures then spiral together and fuse into a seal of the name in the theme's orange that fills the screen, then lifts away before the loop starts again. Shows the 2D name without WebGL, and holds still under `prefers-reduced-motion` |
| `src/lib/name.js`, `src/lib/hooks.js` | stroke list, timing and palette shared by both; the media-query and theme-palette hooks |
| `src/app.css` | page styles on top of the theme |
| `src/stroke-data.json` | stroke data for 林, 恩, 力 (hanzi-writer-data 2.0.1) |
| `theme.json`, `tools/theme.js` | the shared theme, pinned and hash-checked; `node tools/theme.js --bump` takes the newest version |
| `vite.config.mjs`, `package.json` | React 19 + Vite; the build inlines the pinned theme into every page and uses relative asset paths, so it also works under `/pr-<number>/` |
| `tools/build.js` | `node tools/build.js --site` (or `npm run build`) runs Vite into `dist/` and stages `site/`; runs `npm ci` first when `node_modules` is missing. `npm run dev` serves the pages with hot reload |
| `tools/check.js` | checks the built pages: the theme script parses, the React root is there, every referenced asset exists |
| `tools/redirects.js` | CI: writes the `_redirects` rules for closed PRs, within Cloudflare's 100 dynamic rules (the newest 100 keep their deep links) |
| `tools/stage-previews.sh` | CI: stages `site/` with main and every open PR at `/pr-<number>/`, and a `_redirects` that sends the link of every closed or merged PR to the home page |
| `wrangler.jsonc` | Cloudflare Worker (static assets) on a custom domain |
| `original.html` | the first, unthemed version (uses Hanzi Writer), kept as a backup |

Every open PR is previewed at `https://xn--tfr143asrf.yannislam.org/pr-<number>/` (public, `noindex`; short form `https://cn.yannisl.am/pr-<number>/`, which redirects); the deploy comments the short link on the PR once it is live, and closing the PR removes it. `main` is merged into it a few times a day ([How it is built](#how-it-is-built)), which rebuilds the preview. CI stages and deploys through the shared workflows in `.github/workflows/pr-previews*.yml`; `tools/stage-previews.sh` is the by-hand equivalent (see docs/manual-deploy.md).

Every push to `main` builds (`.github/workflows/deploy.yml`) and deploys (`.github/workflows/pr-previews-deploy.yml`); PRs build and get a preview (`pr-previews.yml`). When Actions cannot run, deploy by hand: see [docs/manual-deploy.md](docs/manual-deploy.md). The repo needs the secrets `CLOUDFLARE_API_TOKEN` (Workers Scripts: Edit, plus DNS: Edit and Zone: Read on yannislam.org for the custom domain) and `CLOUDFLARE_ACCOUNT_ID`.

## How it is built

| Workflow | What it does | Keys |
|---|---|---|
| `ci.yml` | shared lint; on a Dependabot PR also the build; merges Dependabot PRs that pass (patch, minor, dev-only majors) | none |
| `deploy.yml` | tests the tools, builds and checks the pages (no deploy) | none |
| `pr-previews.yml` | builds each open PR once per commit as an artifact `pr-<n>-<sha>`, through the shared `preview-build`; no secrets meet PR code | none |
| `pr-previews-deploy.yml` | publishes `main` and every open PR together to Cloudflare Workers (public), through the shared `preview-deploy` | secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` |
| `retry.yml` | re-runs a job lost with its runner, through the shared `retry-failed` | none |

Shared workflows come from [infra-workflows](https://github.com/AardeYamz/infra-workflows), pinned by SHA. Jobs run on the self-hosted runner named in the `RUNNER` variable.

`main` is merged into every open PR a few times a day, from [infra-sites](https://github.com/AardeYamz/infra-sites) (`bulk-repos.yml`) with a one-hour GitHub App token; no key for it is stored here. A PR that conflicts gets a comment. Add the `no-sync` label to opt a PR out. Fork and Dependabot PRs are skipped.

Every repo, with a diagram: [gitops.md](https://github.com/AardeYamz/dev-repos/blob/main/docs/gitops.md). Keys and how they rotate: [secrets.md](https://github.com/AardeYamz/infra-sites/blob/main/docs/secrets.md).
