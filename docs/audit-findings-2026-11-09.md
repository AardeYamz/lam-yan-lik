# Audit findings, 2026-11-09

Work list for a later fixing agent. Nothing here has been fixed. Each item was checked against the code at `main` (469f0a1). Locations are `path:line` in this repo. No secret values appear in this file; the repo was scanned for credentials and none were found (the only hits are references to the `CLOUDFLARE_API_TOKEN` secret name).

Scope: TODO/FIXME markers (none in the repo), bugs, security, tech currency, CI and docs. Existing open PRs: none (`gh pr list` shows only merged or closed PRs, #1 to #14). No existing TODO or findings doc exists in the repo.

Commands run: `node tools/build.js --site` (passes, theme v2026-11-09-1940 hash-checked), `node tools/check.js` (passes, 3 scripts per page). No `package.json` exists, so there is no npm dependency tree to audit (`npm audit` not applicable). Theme pin `theme.json` is the latest published version.

## Summary

| Severity | Count | IDs |
|---|---|---|
| Critical | 0 | |
| High | 1 | H-1 |
| Medium | 7 | M-1 to M-7 |
| Low | 11 | L-1 to L-11 |

Top five, one line each:

1. H-1: PR code runs in the production deploy job and can alter the site that gets uploaded.
2. M-1: CI builds on Node 24; the current LTS is Node 26.
3. M-2: Nine action references use floating major tags, not full commit SHAs (the org rule in the global CLAUDE.md).
4. M-3: `node tools/theme.js --bump` pins hashes it never checks against the downloaded files.
5. M-4: The home page's name animation loops forever with no pause control (WCAG 2.2.2).

---

## High

- [ ] **H-1: Untrusted PR code runs in the production deploy job and can change the uploaded site**
  - Where: `.github/workflows/deploy.yml:70-74` (stage step, has `GH_TOKEN`), `tools/stage-previews.sh:16` (lists every open PR, no `isCrossRepository` filter), `tools/stage-previews.sh:22-23` (runs each PR's own `tools/build.js`), `.github/workflows/deploy.yml:82-88` (wrangler upload of `site/`).
  - What is wrong: on every push to `main`, the deploy job checks out each open PR's head and runs its `tools/build.js` with `GH_TOKEN` in the environment. The PR's code runs in a process whose working directory is inside the runner workspace (`$GITHUB_WORKSPACE` is set), so it can overwrite the root `site/` that wrangler then deploys to the production origin. The job also holds a `pull-requests: write` token. Fork PRs are included because the list is not filtered by `isCrossRepository`.
  - Why it matters: any branch with a PR (a collaborator's branch, or a fork if fork PRs are allowed on this private repo) can get arbitrary content deployed to the production domain on the next push to `main`, without review. The repo is private, so the exposure is limited to whoever can open PRs, but the design still runs untrusted code in the privileged deploy path.
  - Suggested fix: split the work. Job 1 (no secrets, `contents: read`, no write token) builds `main` and every open PR into artifacts. Job 2 (deploy) only downloads the artifact of `main` and of the PR builds and uploads them; it never executes PR code. Filter fork PRs out of previews, or require a label or maintainer approval before a PR is built. Add `persist-credentials: false` to the checkout at `deploy.yml:55-58` too (see M-7).
  - Verify: open a throwaway PR whose `tools/build.js` writes `$GITHUB_WORKSPACE/site/marker.txt`; after a push to `main` the marker must not appear on the live site (`https://xn--tfr143asrf.yannislam.org/marker.txt` returns 404). Then confirm the deploy job's log shows PR builds happening in the build job only.

## Medium

- [ ] **M-1: CI runs on Node 24, not the current LTS (Node 26)**
  - Where: `.github/workflows/deploy.yml:33` and `:62` (`node-version: 24`).
  - What is wrong: `nodejs.org/dist/index.json` lists v26.13.0 as the newest LTS ("Lithium"); v24 is an older line (Krypton).
  - Why it matters: the global rule is latest stable or current LTS for workflows. Node 24 is going into maintenance.
  - Suggested fix: set `node-version: 26` in both places (the build only needs Node for `tools/build.js` and `tools/check.js`; run `node tools/build.js --site && node tools/check.js` locally on Node 26 first).
  - Verify: the build job on the PR passes; `node --version` in the job log reports v26.x.

- [ ] **M-2: GitHub Actions are not pinned to full commit SHAs**
  - Where: `.github/workflows/deploy.yml:27`, `:31`, `:55`, `:60`, `:65`, `:82`; `.github/workflows/sync-prs.yml:29`; `.github/workflows/mermaid-lint.yml:19`, `:22`. Nine references in all: `actions/checkout@v7`, `actions/setup-node@v7`, `cloudflare/wrangler-action@v4`, and `AardeYamz/personal-domain-devops/mermaid-lint@v1`.
  - What is wrong: floating tags. The global CLAUDE.md requires a full 40-character SHA with the release tag as a comment. Latest releases at audit time: `actions/checkout` v7.0.1 (commit `3d3c42e5aac5ba805825da76410c181273ba90b1`), `actions/setup-node` v7.1.0 (`949feb2413d6458794dcd2491c4babbbce0c15c1`), `cloudflare/wrangler-action` v4.1.3 (`953926a2e2182532811c01a25e53647d93bf07c0`). `personal-domain-devops` `v1` currently resolves to `4da582b0c5ee293121988e19d6c67c74c628e46f`; that repo has no GitHub Releases, so use the `v1` tag commit and say so in the comment.
  - Why it matters: a moved tag changes the code that runs with `contents: write` (sync-prs) and Cloudflare credentials (deploy). This is the supply-chain risk the org rule is meant to remove.
  - Suggested fix: replace each reference with `uses: owner/repo@<sha> # vX.Y.Z`. Re-resolve SHAs at fix time with `gh api repos/<owner>/<repo>/commits/<tag> --jq .sha`, since the values above will age. Dependabot `github-actions` ecosystem is a reasonable follow-up to keep them current.
  - Verify: `grep -nE 'uses: [^@]+@[^ ]+' .github/workflows/*.yml` shows only 40-hex refs; the PR's checks are green.

- [ ] **M-3: `theme.js --bump` pins hashes it never verifies**
  - Where: `tools/theme.js:41-45`.
  - What is wrong: `--bump` takes the newest version and its hashes from `versions.json` and writes `theme.json`. It never downloads `yl-theme.css` / `yl-theme.js` to check that the served files match those hashes. The normal path (lines 47-55) verifies against `theme.json`, so the check only proves the file matches whatever was pinned, not that it is the file the author published.
  - Why it matters: the theme is inlined into every page (`src/pages/*.html` via `/*{{theme:...}}*/`), so a bad pin ships to all visitors. A bump can pin a bad or changed file with no warning.
  - Suggested fix: in `--bump`, `get()` each file in `FILES` for the new version, hash it, and refuse to write `theme.json` if the hash differs from `versions.json`. Optionally also `console.log` the hashes for review.
  - Verify: run `node tools/theme.js --bump` against a fixture server whose `versions.json` hash is wrong; it must exit non-zero and leave `theme.json` unchanged.

- [ ] **M-4: Home page name animation loops forever with no pause control**
  - Where: `src/pages/index.html:45` (`playName(strokes,{loop:true,speed:.45})`), `src/name.js:58-64` (`iterations: Infinity`). The pause button exists only on `src/pages/stroke-order.html:35`.
  - What is wrong: the home page animates continuously (about 2.5 s hold plus fade per cycle) and offers no way to stop it.
  - Why it matters: WCAG 2.2.2 (Pause, Stop, Hide) for moving content that runs more than 5 seconds; it also distracts users with vestibular or attention issues.
  - Suggested fix: add a pause/stop control on the home page (reuse the pattern at `stroke-order.html:56-59`), or stop after one cycle on the home page.
  - Verify: the home page has a visible control that stops the animation; keyboard-only navigation reaches it; an axe or Lighthouse accessibility run has no 2.2.2 finding.

- [ ] **M-5: Animations ignore `prefers-reduced-motion`**
  - Where: `src/name.js:50-66` (`playName`), used by `src/pages/index.html:45` and `src/pages/stroke-order.html:51`. The theme CSS has one `prefers-reduced-motion` rule (in the pinned `yl-theme.css`), but it does not reach Web Animations created by this script.
  - What is wrong: users who ask for reduced motion still get the full stroke animation.
  - Why it matters: WCAG 2.3.3 (Animation from Interactions) and general expectation; the rule is cheap to honour.
  - Suggested fix: in `playName`, if `matchMedia('(prefers-reduced-motion: reduce)').matches`, draw the final state (`strokeDashoffset: 0`, no animation) instead of animating, and re-check on `change`.
  - Verify: with the OS or DevTools "reduce motion" setting on, the name appears fully drawn with no stroke animation on both pages.

- [ ] **M-6: `gh pr list` silently truncates at 30 PRs**
  - Where: `tools/stage-previews.sh:16` (`gh pr list --state open --json number`), `.github/workflows/sync-prs.yml:61` (`gh pr list --state open ...`). Both lack `--limit`. Compare `tools/stage-previews.sh:45`, which uses `--limit 1000`.
  - What is wrong: `gh` defaults to 30 results. With more than 30 open PRs, the deploy silently omits the previews of the rest (and the deploy replaces every asset, so their existing previews disappear), and sync-prs never merges main into them.
  - Why it matters: silent data loss for previews and missed sync, with no error.
  - Suggested fix: add `--limit 1000` to both calls.
  - Verify: `gh pr list --state open --limit 1000 --json number` is the list used; a dry run with `PREVIEW_PRS` unset and 31 open PRs (or a test repo) stages all of them.

- [ ] **M-7: Checkout leaves the GitHub token in `.git/config` in jobs that run untrusted code or write to the repo**
  - Where: `.github/workflows/deploy.yml:55-58` (deploy job, `ref: main`, no `persist-credentials: false`, token has `pull-requests: write`), `.github/workflows/sync-prs.yml:29-32` (token has `contents: write`, the job then fetches and checks out PR branches).
  - What is wrong: the default `persist-credentials: true` stores the job token in the git config, where any code in the checkout (including a PR's `tools/build.js`, see H-1) can read it.
  - Why it matters: it widens the blast radius of H-1 and of any future code path that runs PR content in the sync job.
  - Suggested fix: `persist-credentials: false` on both checkouts; push in sync-prs with an explicit `git push` using `GH_TOKEN` through the environment, or keep credentials but only in jobs that run no PR code.
  - Verify: after checkout, `git -C . config --list --show-origin | grep -i extraheader` returns nothing in those jobs; the sync-prs push still succeeds on a test PR.

## Low

- [ ] **L-1: `not_found_handling: "404-page"` but the build never creates a 404 page**
  - Where: `wrangler.jsonc:14`; `tools/build.js:14` (`PAGES` has only `index.html` and `stroke-order/index.html`).
  - What is wrong: `/nope` on the live site returns a 404 with an empty body (platform default), not the intended page.
  - Why it matters: the config says a custom 404 exists; it does not.
  - Suggested fix: add `src/pages/404.html` (themed, with a link home) and map it in `tools/build.js` `PAGES` to `404.html`; or set `not_found_handling` to `"none"` if a plain 404 is intended.
  - Verify: `curl -s -o /dev/null -w '%{http_code}' https://xn--tfr143asrf.yannislam.org/nope` is 404 and the body contains the new page (or the config value is changed).

- [ ] **L-2: Dead branch in `playName`**
  - Where: `src/name.js:56` (`if (!loop) return ...`) and `:57-64` for the loop path.
  - What is wrong: both callers pass `loop: true` (`src/pages/index.html:45`, `src/pages/stroke-order.html:51`), so the non-loop branch never runs.
  - Why it matters: untested code that will drift; it also needs `fill: 'both'` semantics that nobody checks.
  - Suggested fix: remove the `loop` option and its non-loop branch, or keep it and add a caller that uses it. Prefer removal.
  - Verify: `grep -n "playName(" src` shows only loop callers; both pages still animate.

- [ ] **L-3: Stale references in `tools/theme.js`**
  - Where: `tools/theme.js:8` (`yl-fonts.css ... stays in src/css/`; there is no `src/css/`), `tools/theme.js:9` (`tools/build.ps1 does the same fetch in PowerShell`; there is no `tools/build.ps1`).
  - What is wrong: comments describe files that do not exist in this repo.
  - Suggested fix: delete both sentences, or restore the files they describe if they still matter.
  - Verify: `ls tools src/css` shows the files the comments name, or the comments are gone.

- [ ] **L-4: Home page has no heading**
  - Where: `src/pages/index.html:26-29`. The only page heading is the `<h1>` on `stroke-order.html:27`.
  - What is wrong: screen-reader users get no document heading structure on the home page; the name is in an `svg role="img"` (`index.html:27`), which is fine for the name itself.
  - Suggested fix: add a visually hidden `<h1>` (for example `林恩力` or "Lam Yan Lik") inside `<main>`, using the theme's existing visually-hidden class if it has one, otherwise a small inline rule.
  - Verify: an accessibility tree dump shows one `heading level 1` on the home page.

- [ ] **L-5: `wranglerVersion` is a floating major**
  - Where: `.github/workflows/deploy.yml:87` (`wranglerVersion: '4'`). Latest published wrangler at audit time: 4.159.0 (`npm view wrangler version`).
  - What is wrong: the comment says the pin exists to stop a fallback to wrangler 3, which the major pin does; but the version still floats within 4.
  - Suggested fix: pin the exact latest version (`'4.159.0'` at audit time) and bump it deliberately, as the global rule asks for dependencies.
  - Verify: the deploy job log prints the pinned wrangler version.

- [ ] **L-6: Stroke data attribution and licence are not recorded**
  - Where: `src/stroke-data.json` (data from `hanzi-writer-data` 2.0.1, see `README.md:10`). The npm package reports `license = 'SEE LICENSE IN ARPHICPL.TXT'`. The repo has no `LICENSE` file and no attribution text.
  - What is wrong: third-party data is redistributed in the public site without a recorded licence or notice.
  - Suggested fix: decide the licence for the site and the data; add a `NOTICE` or a README section that carries the upstream licence text and notice the package requires. Confirm the obligations by reading the package's `ARPHICPL.TXT` before choosing wording.
  - Verify: the repo has a licence or notice file that names `hanzi-writer-data` and the Arphic licence.

- [ ] **L-7: No Content-Security-Policy on the site**
  - Where: `tools/build.js:39` (writes `_headers` with Referrer-Policy, nosniff and no-cache only).
  - What is wrong: no CSP, no `frame-ancestors`, no HSTS. Pages are self-contained (inline script and style), so a restrictive CSP needs hashes or nonces; the theme is inlined at build time, which makes a `script-src 'self' 'sha256-...'` policy practical.
  - Suggested fix: add a CSP built from the inlined hashes (or at least `frame-ancestors 'none'` and `base-uri 'none'`), plus `Strict-Transport-Security` if Cloudflare does not already add it.
  - Verify: `curl -sI https://xn--tfr143asrf.yannislam.org/` shows the new headers, and the pages still render with no console CSP errors.

- [ ] **L-8: `tools/check.js` checks less than its header says**
  - Where: `tools/check.js:6` (fixed list of two pages), `:9` (regex matches only a bare `<script>` tag).
  - What is wrong: a `<script src>` or `<script type="module">` is skipped silently; no link or asset check exists, so a broken `href` passes CI.
  - Suggested fix: match `<script\b[^>]*>` and parse inline bodies; scan `dist/**/*.html` instead of a fixed list; optionally check that relative `href` and `src` targets exist.
  - Verify: add a page with a `<script type="module">` containing a syntax error; the check must fail.

- [ ] **L-9: `|| true` turns any merge failure into a reported conflict**
  - Where: `.github/workflows/sync-prs.yml:47` (`git merge ... >/dev/null 2>&1 || true`), `:53-54` (any failure reports "conflicts with main" and comments on the PR).
  - What is wrong: a failed fetch, a dirty index or a hook failure is reported as a merge conflict, and the real error is hidden in `/dev/null`.
  - Suggested fix: distinguish "unmerged paths present" (`git diff --name-only --diff-filter=U` non-empty) from other failures, and print the merge output on a real failure.
  - Verify: a test run with a forced non-conflict failure reports that failure, not a conflict.

- [ ] **L-10: Favicon links point at an older theme version**
  - Where: `src/pages/index.html:6` and `src/pages/stroke-order.html:6` use `https://theme.yannislam.org/v2026-11-04-2151/...`; `theme.json` pins `v2026-11-09-1940`.
  - What is wrong: the icons are hard-coded to a previous theme version, and they load from the theme server outside the pinned, hash-checked path.
  - Why it matters: stale branding if the theme changes the icon, and an unpinned external fetch. The URLs still return 200 at audit time.
  - Suggested fix: take the favicon URLs from the pinned version (for example by writing them in `tools/build.js` from `theme.json`), or copy the icon files into the build from the verified cache.
  - Verify: `grep -rn "v20" src/pages` shows only the pinned version; `node tools/build.js --site` output contains the pinned version string.

- [ ] **L-11: Stroke-order Pause button does not expose its state**
  - Where: `src/pages/stroke-order.html:35` and `:56-59` (label changes between "Pause" and "Resume", no `aria-pressed` or `aria-label` update).
  - What is wrong: the toggle state is only conveyed by the text change; screen readers announce no state change.
  - Suggested fix: keep the visible text, and update `aria-pressed` (or a live region) on each toggle.
  - Verify: the accessibility tree shows the pressed state changing when the button is activated.

---

## Notes for the fixing agent

- Order of work: H-1 first (structural CI change), then M-7 (same jobs), M-6, M-2, M-1, then the rest.
- The Node bump (M-1) and the SHA pins (M-2) touch the same workflow files as H-1; do them in one PR or land H-1 first to avoid conflicts.
- Verify workflow changes with `act -l` and the affected jobs as the global CLAUDE.md asks, from a checkout with a real `.git` directory (not a worktree). Podman may need to be started first.
- Not in scope and not a finding: `.github/workflows/mermaid-lint.yml` lints Markdown in this repo; this file has no mermaid blocks.
