#!/usr/bin/env bash
# Stages site/ for the Worker: main at the root, and every open pull request at /pr-<number>/, each built with its own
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

prs="${PREVIEW_PRS:-$(gh pr list --state open --json number --jq '.[].number')}"
for n in $prs; do
  git fetch --quiet origin "pull/$n/head"
  sha=$(git rev-parse --short FETCH_HEAD)
  dir="$tmp/pr-$n"
  rm -rf "$dir"
  git worktree add --detach "$dir" FETCH_HEAD >/dev/null
  if (cd "$dir" && node tools/build.js --site) && test -f "$dir/site/index.html"; then
    mkdir -p "site/pr-$n"
    # The PR's pages only; its _headers would be ignored here anyway (the root one covers /pr-*).
    cp -r "$dir/site/." "site/pr-$n/"
    rm -f "site/pr-$n/_headers"
    echo "staged /pr-$n/"
    echo "$n $sha" >> "$tmp/staged.txt"
  else
    echo "::warning::PR #$n skipped: it did not build"
    rm -rf "site/pr-$n"
    echo "$n $sha" >> "$tmp/skipped.txt"
  fi
  git worktree remove --force "$dir"
done

# Previews are not for search engines. Appended to the root rules build.js wrote.
printf '/pr-*\n  X-Robots-Tag: noindex, nofollow\n' >> site/_headers
