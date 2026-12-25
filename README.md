# 林恩力 (Lam Yan Lik) Written Stroke by Stroke (lam-yan-lik)

[![CI](https://github.com/AardeYamz/lam-yan-lik/actions/workflows/ci.yml/badge.svg)](https://github.com/AardeYamz/lam-yan-lik/actions/workflows/ci.yml)
[![Build and deploy](https://github.com/AardeYamz/lam-yan-lik/actions/workflows/deploy.yml/badge.svg)](https://github.com/AardeYamz/lam-yan-lik/actions/workflows/deploy.yml)
[![codecov](https://codecov.io/gh/AardeYamz/lam-yan-lik/graph/badge.svg)](https://codecov.io/gh/AardeYamz/lam-yan-lik)
[![Release](https://img.shields.io/github/v/release/AardeYamz/lam-yan-lik)](https://github.com/AardeYamz/lam-yan-lik/releases)
[![PR previews](https://github.com/AardeYamz/lam-yan-lik/actions/workflows/pr-previews.yml/badge.svg)](https://github.com/AardeYamz/lam-yan-lik/actions/workflows/pr-previews.yml)
[![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![three.js](https://img.shields.io/badge/three.js-0.187-000000?logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Node](https://img.shields.io/badge/Node-26-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/Code-MIT-yellow.svg)](LICENSE)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-f38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)

林恩力 (Lam Yan Lik) written stroke by stroke, live at https://林恩力.yannislam.org (`xn--tfr143asrf.yannislam.org`). Public, no Cloudflare Access. https://cn.yannislam.org redirects here (a Single Redirect in the zone's DNS config); zh.yannislam.org is kept free for a translation.

## Architecture

```mermaid
flowchart LR
    subgraph repo["lam-yan-lik"]
        src["src/<br/>React pages + stroke data"]
        theme["theme.json<br/>pinned, hash-checked"]
    end
    theme --> vite
    src --> vite["Vite build<br/>tools/build.js"]
    vite --> check["tools/check.js"]
    check --> stage["tools/stage-previews.sh<br/>site/: main + /pull/N/"]
    stage --> cf["Cloudflare Worker<br/>static assets"]
    cf --> site["林恩力.yannislam.org"]
    yl["yl-theme"] -. "tools/theme.js --bump" .-> theme
    dns["zone DNS"] -. "cn. redirect" .-> site
    gh["GitHub Actions<br/>deploy.yml, pr-previews*.yml"] --> vite
```

- **Pages:** `/` (the name in 3D or 2D), `/stroke-order/` and `/copy/`; one HTML shell each in `src/pages/`, mounting a React entry from `src/entries/`.
- **Build:** the pinned theme is inlined into every page and assets use relative paths, so the same build works at `/` and under `/pull/<number>/`.
- **Previews:** every open PR is served at `https://xn--tfr143asrf.yannislam.org/pull/<number>/` (public, `noindex`; short form `https://cn.yannisl.am/pull/<number>/`), and listed at `/pulls/`. Fork PRs are not built. Closing a PR removes it, and its link redirects to the home page (`tools/redirects.js`; within Cloudflare's 100 dynamic rules, the newest 100 closed PRs keep their deep links). CI stages and deploys through the shared workflows in `.github/workflows/pr-previews*.yml`; `tools/stage-previews.sh` is the by-hand equivalent ([docs/manual-deploy.md](docs/manual-deploy.md)).
- **Deploy:** every push to `main` builds and deploys through the shared workflows. Needs the secrets `CLOUDFLARE_API_TOKEN_SCOPED` (Editor on the `lam-yan-lik` Worker only; changing the custom domain needs a wider token and `wrangler triggers deploy`) and `CLOUDFLARE_ACCOUNT_ID`. A fork has neither, so its deploy fails by design.
- **Versions:** each `main` commit that deploys gets a tag and a [GitHub Release](https://github.com/AardeYamz/lam-yan-lik/releases) named `vCCYYMMDD-HHMMSS` (UTC), with generated notes. PR previews are not tagged. When merges land close together, one deploy covers them and only the newest commit is tagged.

## Layout

```
src/
  pages/          HTML shells: index.html, stroke-order/, copy/
  entries/        React entry per page (home, stroke-order, copy)
  components/     Name3D (three.js) and NameSvg (2D strokes)
  lib/            shared hooks, name data helpers, and portrait.js: the portrait the 3D name fuses into, as points
  portrait.webp    its source: front color, facing, front and back depth, cutout and back color side by side, measured from photos
  glasses.json     the glasses, as lines in 3D that stand clear of the face
  stroke-data.json
tools/            build.js, check.js, redirects.js, stage-previews.sh, theme.js (pin/bump yl-theme)
theme.json        pinned yl-theme version and hash
docs/             manual deploy, audit findings
licenses/         third-party licence texts (NOTICE.md)
.github/          CI, deploy and PR-preview workflows, Dependabot
wrangler.jsonc    Cloudflare Worker config
```

## Related repos

| Repo                                                            | Role                |
| --------------------------------------------------------------- | ------------------- |
| [infra-workflows](https://github.com/AardeYamz/infra-workflows) | shared CI workflows |

The theme, the zone's DNS and the Cloudflare token are managed in other repositories.

## Commands

```
npm ci           # set up
npm run dev      # dev server with hot reload
npm run build    # Vite into dist/, staged to site/
npm run check    # verify the built pages
```

## How it is built

| Workflow                 | What it does                                                                                                                                                           | Keys                                                                                                     |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `ci.yml`                 | shared lint, CodeQL and dependency review; on a Dependabot PR also the build; merges Dependabot PRs that pass (patch, minor, dev-only majors)                          | none                                                                                                     |
| `deploy.yml`             | tests the tools, builds and checks the pages (no deploy)                                                                                                               | none                                                                                                     |
| `pr-previews.yml`        | builds each open PR once per commit as an artifact `pr-<n>-<sha>`, through the shared `preview-build`; no secrets meet PR code                                         | none                                                                                                     |
| `pr-previews-deploy.yml` | publishes `main` and every open PR together to Cloudflare Workers (public), through the shared `preview-deploy`; then tags and releases a newly deployed `main` commit | secrets `CLOUDFLARE_API_TOKEN_SCOPED` (Editor on the `lam-yan-lik` Worker only), `CLOUDFLARE_ACCOUNT_ID` |
| `retry.yml`              | re-runs a job lost with its runner, through the shared `retry-failed`                                                                                                  | none                                                                                                     |

Shared workflows come from [infra-workflows](https://github.com/AardeYamz/infra-workflows), pinned by SHA. Jobs run on GitHub-hosted runners.

## Docs

- [docs/manual-deploy.md](docs/manual-deploy.md): deploying by hand when Actions cannot run.

## Third-party licences

The stroke data is under the [Arphic Public License](licenses/ARPHICPL.TXT), and other third-party parts keep their own licences: [NOTICE.md](NOTICE.md).
