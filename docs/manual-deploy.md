# Manual deploy from the CLI

How to build and deploy 林恩力.yannislam.org from your own machine when GitHub Actions can't run (for example when
Actions billing fails and jobs never start). These steps do what `.github/workflows/pr-previews-deploy.yml` does: they publish main
at the root and every open PR at `/pull/<number>/`.

> **A deploy replaces all of the Worker's assets.** Always stage main _and_ every open PR (step 3). If you deploy a
> plain `node tools/build.js --site`, every preview disappears. If you deploy from a PR branch, that PR's version goes
> live as the production site.

## 1. Prerequisites

| Tool                                                                | Check            | Notes                                                       |
| ------------------------------------------------------------------- | ---------------- | ----------------------------------------------------------- |
| Node.js 26 or newer                                                 | `node --version` | the version CI uses                                         |
| git                                                                 | `git --version`  |                                                             |
| GitHub CLI, logged in                                               | `gh auth status` | lists the open PRs to stage                                 |
| Cloudflare access to the account that owns the `lam-yan-lik` Worker |                  | wrangler runs through `npx`, so there is nothing to install |

On Windows, run every command below in **Git Bash** (`tools/stage-previews.sh` is a bash script).

## 2. Log in to Cloudflare

```bash
npx wrangler@4 whoami      # "You are logged in..." means you can skip this step
npx wrangler@4 login
```

`login` opens an authorize page in your browser: click **Allow** within 2 minutes.

- **No browser opened?** Run `npx wrangler@4 login --browser=false`, then open the link it prints.
- **"Received query string parameter doesn't match"?** You clicked Allow on a tab left over from an earlier attempt.
  Close every Cloudflare authorize tab and run `login` again.
- **Using a token instead of a browser login** (the same secrets CI uses):

  ```bash
  export CLOUDFLARE_API_TOKEN=...   # Workers Scripts: Edit, DNS: Edit, Zone: Read on yannislam.org
  export CLOUDFLARE_ACCOUNT_ID=...
  ```

  Keep the token out of the repo and out of shell history files you sync.

## 3. Stage the site (main and every open PR)

Run this from the **main checkout**, on `main`, brought up to date:

```bash
cd ~/GitHub/lam-yan-lik
git switch main
git fetch origin && git merge --ff-only origin/main

GH_TOKEN=$(gh auth token) GH_REPO=AardeYamz/lam-yan-lik bash tools/stage-previews.sh
```

The script:

1. builds main into `site/` (it runs `npm ci` first if `node_modules` is missing);
2. builds each open PR from this repository (not from forks) in a temporary worktree and copies it to `site/pull/<number>/`;
3. writes `site/_redirects`, which sends links to closed PRs to the home page.

At the end, `ls site` should list `index.html`, `stroke-order/`, `_headers`, `_redirects`, `assets/` and one `pull/<n>/` per
open PR. A PR that fails to build is skipped with a warning; the rest still deploy.

To stage only some PRs, set `PREVIEW_PRS="28 29"` before the command. Building a PR runs its code on your machine: never
name a fork's PR you have not read.

## 4. Deploy

```bash
npx wrangler@4 deploy
```

This uses `wrangler.jsonc`: an assets-only Worker on the custom domain `xn--tfr143asrf.yannislam.org`. The output ends with
the domain and a `Current Version ID`.

## 5. Check it is live

```bash
for p in "" stroke-order/ pull/28/; do
  printf '/%s ' "$p"; curl -s -o /dev/null -w '%{http_code}\n' "https://xn--tfr143asrf.yannislam.org/$p"
done
```

Every path should return `200`. Previews are also at `https://cn.yannisl.am/pull/<number>/`.

CI normally comments the preview link on each PR. To do that by hand:

```bash
gh pr comment 28 --body "**Preview:** https://cn.yannisl.am/pull/28/ (deployed manually)"
```

## Build and check without deploying

```bash
node tools/build.js --site   # builds dist/ and stages site/ for main only
node tools/check.js          # checks the built pages parse and their assets exist
npm run dev                  # local dev server with hot reload
```

To look at a built `site/` in a browser, serve it from **outside** the folder, so the next build can still replace it
(Windows locks a directory that a running process is using as its working directory):

```bash
python -m http.server 8080 --directory site
```

## Roll back

Each deploy is a new Worker version. To go back to an earlier one:

```bash
npx wrangler@4 deployments list
npx wrangler@4 rollback <version-id>
```

The [releases](https://github.com/AardeYamz/lam-yan-lik/releases) say which commit each version of `main` was. A deploy by hand
makes none: the next deploy from Actions tags `main` if that commit has no release yet.

## Log out

```bash
npx wrangler@4 logout
```
