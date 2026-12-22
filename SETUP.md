# Backend setup (Appwrite project 68bdcae500280a7b05b9, Frankfurt)

This is already configured. Use this page to understand it or rebuild it.

## Functions (free plan: max 2)

| Function | Built from | Execute | Notes |
|---|---|---|---|
| `api` | GitHub `AdeShaq/PRINTA-APP`, folder `functions/api` | anyone (each scope checks the caller) | secrets: `IP_HASH_SALT`, `ADMIN_CODE_PEPPER` |
| `cleanup` | GitHub, folder `functions/cleanup` | nobody (runs every 60 min) | secret: `ADMIN_CODE_PEPPER` (same value as `api`) |

Both are linked to the repo; pushing to the linked branch redeploys them. After editing
`shared/` or `functions/_lib/`, run `npm run sync:functions` and commit the copies.

One-off migration (safe to re-run): Functions → cleanup → Execute, body `{"mode":"migrate"}`.

## Auth

Email/password, anonymous (customers) and JWT on; other methods off. Password dictionary,
personal-data check, history (5), breached-password rejection and sign-out-on-password-change on.

## Master admin

Create an Appwrite user (Auth → Users) and add the labels `admin` and `master`. Sign in at
`/admin/login` with that email and password. Staff access codes are created from Access Control.

## Platforms

Keep only the hostnames you use (production domain, `localhost` for development).

## Reproducible provisioning

`scripts/provision.mjs --phase=additive|lockdown` and `--migrate` do the same with a server API key.
