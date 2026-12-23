#!/usr/bin/env bash
# Stages site/ for the Worker: main at the root, and every open pull request at /pull/<number>/, each built with its own
# tools/build.js. A Worker deploy replaces all its assets, so every deploy rebuilds main and all open PRs.
#
# Run from the repo root on main, with GH_TOKEN (and GH_REPO) set for `gh`. Writes "<number> <sha>" lines to
# $RUNNER_TEMP/staged.txt (built) and skipped.txt (did not build), which the comment step reads afterwards.
#   PREVIEW_PRS="5 7" overrides the list of PRs (for testing locally).
set -euo pipefail

tmp="${RUNNER_TEMP:-$(mktemp -d)}"
: > "$tmp/staged.txt"; : > "$tmp/skipped.txt"

node tools/build.js --site
test -f site/index.html

# This builds each PR on this machine, so fork PRs are left out. Naming one in PREVIEW_PRS runs its code here.
prs="${PREVIEW_PRS:-$(gh pr list --state open --limit 1000 --json number,isCrossRepository --jq '.[] | select(.isCrossRepository | not) | .number')}"
for n in $prs; do
  git fetch --quiet origin "pull/$n/head"
  sha=$(git rev-parse --short FETCH_HEAD)
  dir="$tmp/pull-$n"
  rm -rf "$dir"
  git worktree add --detach "$dir" FETCH_HEAD >/dev/null
  if (cd "$dir" && env -u GH_TOKEN -u CLOUDFLARE_API_TOKEN node tools/build.js --site) && test -f "$dir/site/index.html"; then
    mkdir -p "site/pull/$n"
    # The PR's pages only; its _headers would be ignored here anyway (the root one covers /pull/*).
    cp -r "$dir/site/." "site/pull/$n/"
    rm -f "site/pull/$n/_headers"
    echo "staged /pull/$n/"
    echo "$n $sha" >> "$tmp/staged.txt"
  else
    echo "::warning::PR #$n skipped: it did not build"
    rm -rf "site/pull/$n"
    echo "$n $sha" >> "$tmp/skipped.txt"
  fi
  git worktree remove --force "$dir"
done

# Previews are not for search engines. Appended to the root rules build.js wrote. The root CSP is dropped there: its
# hashes are main's (a PR may change the inline theme), and the /pulls/ list loads its grid from another host.
printf '/pull/*\n  ! Content-Security-Policy\n  X-Robots-Tag: noindex, nofollow\n/pulls/*\n  ! Content-Security-Policy\n  X-Robots-Tag: noindex, nofollow\n' >> site/_headers

# A closed or merged PR's preview is gone, so send its old link to the home page instead of a 404 (tools/redirects.js
# keeps the rules within Cloudflare's limits).
gh pr list --state all --limit 5000 --json number,state --jq '.[] | select(.state != "OPEN") | .number' | node tools/redirects.js > site/_redirects
echo "$(grep -c . site/_redirects) redirect rules for closed PRs"
