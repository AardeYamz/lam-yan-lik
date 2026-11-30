# lam-yan-lik

[![CI](https://github.com/AardeYamz/lam-yan-lik/actions/workflows/ci.yml/badge.svg)](https://github.com/AardeYamz/lam-yan-lik/actions/workflows/ci.yml)
[![Build and deploy](https://github.com/AardeYamz/lam-yan-lik/actions/workflows/deploy.yml/badge.svg)](https://github.com/AardeYamz/lam-yan-lik/actions/workflows/deploy.yml)
[![PR previews](https://github.com/AardeYamz/lam-yan-lik/actions/workflows/pr-previews.yml/badge.svg)](https://github.com/AardeYamz/lam-yan-lik/actions/workflows/pr-previews.yml)
[![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![three.js](https://img.shields.io/badge/three.js-0.187-000000?logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Node](https://img.shields.io/badge/Node-26-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-f38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)

林恩力 (Lam Yan Lik) written stroke by stroke, live at https://林恩力.yannislam.org (`xn--tfr143asrf.yannislam.org`). Public, no Cloudflare Access. https://cn.yannislam.org redirects here (a Single Redirect in the infra-dns repo); zh.yannislam.org is kept free for a translation.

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
    check --> stage["tools/stage-previews.sh<br/>site/: main + /pr-N/"]
    stage --> cf["Cloudflare Worker<br/>static assets"]
    cf --> site["林恩力.yannislam.org"]
    yl["yl-theme"] -. "tools/theme.js --bump" .-> theme
    dns["infra-dns"] -. "cn. redirect" .-> site
    gh["GitHub Actions<br/>deploy.yml, pr-previews*.yml"] --> vite
    sync["infra-sites<br/>merges main into open PRs"] --> gh
```

- **Pages:** `/` (the name in 3D or 2D), `/stroke-order/` and `/copy/`; one HTML shell each in `src/pages/`, mounting a React entry from `src/entries/`.
- **Build:** the pinned theme is inlined into every page and assets use relative paths, so the same build works at `/` and under `/pr-<number>/`.
- **Previews:** every open PR is served at `https://xn--tfr143asrf.yannislam.org/pr-<number>/` (public, `noindex`; short form `https://cn.yannisl.am/pr-<number>/`). Closing a PR removes it, and its link redirects to the home page (`tools/redirects.js`; within Cloudflare's 100 dynamic rules, the newest 100 closed PRs keep their deep links). CI stages and deploys through the shared workflows in `.github/workflows/pr-previews*.yml`; `tools/stage-previews.sh` is the by-hand equivalent ([docs/manual-deploy.md](docs/manual-deploy.md)).
- **Deploy:** every push to `main` builds and deploys through the shared workflows. Needs the secrets `CLOUDFLARE_API_TOKEN` (Workers Scripts: Edit, plus DNS: Edit and Zone: Read on yannislam.org) and `CLOUDFLARE_ACCOUNT_ID`.
- **Sync:** infra-sites merges `main` into every open PR branch a few times a day, which rebuilds its preview, and reports conflicts on the PR. The `no-sync` label opts a PR out.

## Layout

```
src/
  pages/          HTML shells: index.html, stroke-order/, copy/
  entries/        React entry per page (home, stroke-order, copy)
  components/     Name3D (three.js) and NameSvg (2D strokes)
  lib/            shared hooks, name data helpers, and backdrop.js: the landscape (forest, lotus pond, mountain) painted
                  behind the 3D name and reflected in its glass
  stroke-data.json
tools/            build.js, check.js, redirects.js, stage-previews.sh, theme.js (pin/bump yl-theme)
theme.json        pinned yl-theme version and hash
docs/             manual deploy, audit findings
.github/          CI, deploy and PR-preview workflows, Dependabot
wrangler.jsonc    Cloudflare Worker config
```

## Related repos

| Repo | Role |
|---|---|
| [yl-theme](https://github.com/AardeYamz/yl-theme) | the shared theme this site pins |
| [infra-dns](https://github.com/AardeYamz/infra-dns) | DNS, including the `cn.` redirect |
| [infra-sites](https://github.com/AardeYamz/infra-sites) | private deploy infrastructure |
| [infra-workflows](https://github.com/AardeYamz/infra-workflows) | shared CI workflows |

## Commands

```
npm ci           # set up
npm run dev      # dev server with hot reload
npm run build    # Vite into dist/, staged to site/
npm run check    # verify the built pages
```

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

## Docs

- [docs/manual-deploy.md](docs/manual-deploy.md): deploying by hand when Actions cannot run.
