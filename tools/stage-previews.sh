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

prs="${PREVIEW_PRS:-$(gh pr list --state open --limit 1000 --json number --jq '.[].number')}"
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

# A closed or merged PR's preview is gone, so send its old link to the home page instead of a 404. Only PRs that are not
# open get a rule (a redirect is checked before the assets, so an open PR's preview must not have one).
# 302, not 301: a PR number is never reused, but a browser should not cache a redirect for a link that may be reopened.
: > site/_redirects
gh pr list --state all --limit 1000 --json number,state --jq '.[] | select(.state != "OPEN") | .number' | sort -n | while read -r n; do
  printf '/pr-%s / 302\n/pr-%s/* / 302\n' "$n" "$n" >> site/_redirects
done
echo "$(grep -c . site/_redirects) redirect rules for closed PRs"
