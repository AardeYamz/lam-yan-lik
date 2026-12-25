# CLAUDE.md

Stroke-order animation of 林恩力. See README.md.

- React 19 + Vite. Edit `src/` (HTML shells in `src/pages/`, one React entry per page in `src/entries/`, components in `src/components/`, shared stroke geometry and timing in `src/lib/name.js`), never `dist/` or `site/` (both git-ignored, rebuilt by `node tools/build.js --site`).
- The header in each HTML shell stays outside React: the theme script fills the logo and the toggle with `innerHTML`.
- Keep `tools/build.js` as the one build command and keep it self-installing: `tools/stage-previews.sh` runs it in a bare checkout of every open PR.
- After changing `Name3D.jsx`, look at the home page in a browser (`npm run dev`): a shader error only shows there, not in the build.
- The theme is not copied here: `theme.json` pins a version of https://theme.yannislam.org and `tools/theme.js` fetches and hash-checks it. To update, run `node tools/theme.js --bump`, rebuild and commit `theme.json`. Change the theme itself in the yl-theme repo.

The theme fetcher itself is shared (`theme-fetch/theme.js` in infra-workflows): `tools/theme.js` downloads it at a pinned commit, checks its SHA-256 and runs it. To update it, change `FETCHER_REF` and `FETCHER_SHA256` there together.

- `original.html` is a backup of the first version; leave it alone.
- Public site, no Cloudflare Access: do not add a Worker script that gates requests, and keep secrets out of `site/`.
