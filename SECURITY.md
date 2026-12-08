# Security policy

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private reporting: **Security → Report a vulnerability** on this repository ([direct link](https://github.com/AardeYamz/lam-yan-lik/security/advisories/new)). Include what you found, how to reproduce it, and what it affects. Expect a first reply within a week.

## Scope

- The site at https://xn--tfr143asrf.yannislam.org (static pages), including its pull-request previews.
- The build and CI pipeline in `.github/workflows/` and `tools/`.

Out of scope: denial-of-service or load testing, social engineering, and findings in third-party services (Cloudflare, GitHub) that I can't fix myself.

## Supported versions

Only the latest build on `main`, which is what is deployed.
