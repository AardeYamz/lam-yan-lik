# CLAUDE.md

Stroke-order animation of 林恩力. See README.md.

- Edit `src/` (pages in `src/pages/`, shared drawing code in `src/name.js`), never `dist/` or `site/` (both git-ignored, rebuilt by `node tools/build.js --site`).
- The theme is not copied here: `theme.json` pins a version of https://theme.yannislam.org and `tools/theme.js` fetches and hash-checks it. To update, run `node tools/theme.js --bump`, rebuild and commit `theme.json`. Change the theme itself in the yl-theme repo.
- `original.html` is a backup of the first version; leave it alone.
- Public site, no Cloudflare Access: do not add a Worker script that gates requests, and keep secrets out of `site/`.
