# DEPLOYMENT.md

Target: `https://rdsarkar.com` (the canonical URL hard-coded in `data/cv.ts` →
`seo.url`, used for the canonical link and all Open Graph tags).

**Host: Cloudflare Pages** (free tier), with the domain registered at
Hostinger and DNS for `rdsarkar.com` and `www.rdsarkar.com`. Confirmed by the
owner on 2026-11-30.

Deployment is automated by **Cloudflare Pages' Git integration**: Cloudflare
watches the repo and rebuilds whenever `main` changes. There is no deploy
workflow in this repository, by design — see
[DECISIONS.md](DECISIONS.md) decision 29. **Full setup and explanation:
[docs/CI_CD.md](docs/CI_CD.md)** — read that first; this document covers the
build itself and the manual alternatives.

`netlify.toml` was removed on 2026-11-30: it was inert once the site moved to
Cloudflare, and only Netlify ever read it.

## Build

```bash
npm ci                  # or npm install; postinstall runs `nuxt prepare`
npm run typecheck       # optional but cheap; currently clean
npm run build           # nuxt build
```

With the default preset (`node-server`, confirmed in a local
`.output/nitro.json`), `nuxt build` produces:

```
.output/
  nitro.json            preset + framework metadata
  public/               client bundle, favicon.svg, og.png, resume.pdf, robots.txt
  server/index.mjs      the Nitro server entry
```

Run it with:

```bash
node .output/server/index.mjs     # honours PORT, default 3000
# or
npm run preview
```

Nitro picks its preset from the environment, and there is no explicit
`nitro.preset` in `nuxt.config.ts`. Inside Cloudflare's builder the
`CF_PAGES` / `WORKERS_CI` variables are set, `std-env` reports the provider as
Cloudflare, and Nitro selects the matching preset on its own — so the
production build needs no configuration. Locally, with none of those set, you
get the default `node-server` output in `.output/`.

## Automated deployment (current setup)

`main` → Cloudflare Pages, via GitHub Actions. Nothing else deploys.

```
push to main
   │
   ├──▶ GitHub Actions ci.yml    typecheck + build  (checks only)
   │
   └──▶ Cloudflare Pages          npm ci → npm run build
            │
            ▼
        rdsarkar.com
```

The two run independently. **Cloudflare does not wait for CI**, so a push
straight to `main` deploys regardless of the tick — work on a branch and merge
after it goes green if you want CI to protect you.

Cloudflare's builder sets `CF_PAGES=1`; `std-env` reports the provider as
`cloudflare_pages`, and Nitro's preset resolver falls back to it when no preset
is named (`_resolve.mjs`: `kebabCase(name) || provider`). So **no `NITRO_PRESET`
is needed** — Nuxt produces a Cloudflare Worker automatically, writing
**`dist/`** (not `.output/`) with `_worker.js/` containing `/api/hire`. The
contact form keeps working. Verified against nitropack 2.14 on 2026-11-30.

Build settings, branch control, DNS and the `www` redirect are documented in
[docs/CI_CD.md](docs/CI_CD.md).

## Hosting options

The three below are the manual alternatives. They remain valid because the
output is a standard Nitro build — useful if you ever move off Cloudflare.

### 1. Any Node host — VPS, Render, Fly, Railway, Coolify

Keeps `POST /api/hire` working. This is the mode the README documents in full,
including a systemd unit.

```bash
npm ci && npm run build
PORT=3000 node .output/server/index.mjs
```

Put a reverse proxy (Nginx, Caddy, Traefik) in front for TLS on
`rdsarkar.com` → `127.0.0.1:3000`.

The systemd unit in [README.md](README.md) is the reference for a VPS. Note it
sets `Environment=NUXT_CONTACT_WEBHOOK_URL=` with an empty value — fill it in,
or better, move it to an `EnvironmentFile=` outside the repo so the webhook URL
is not in a world-readable unit file.

### 2. Netlify

Still possible — Nitro has a `netlify` preset and auto-detects the `NETLIFY`
environment variable. You would need to recreate a `netlify.toml` with
`command = "npm run build"`, `publish = "dist"` and `NODE_VERSION = "20"`; the
one that used to be committed was deleted when the site moved to Cloudflare.

Set `NUXT_CONTACT_WEBHOOK_URL` in the Netlify UI under site environment
variables, never in a committed file. The endpoint runs as a Netlify
function.

### 3. Static hosting — GitHub Pages, S3, Cloudflare Pages, plain Nginx

```bash
npm run generate        # → .output/public/
```

Upload `.output/public`. **There is no server in this mode, so `/api/hire` does
not exist.** `HireModal.vue` will catch the failed `$fetch`, show its error
state, and offer the `mailto:` link — the form degrades rather than breaks. If
you choose static hosting, consider pointing the form at a hosted form service
instead; that change belongs in `HireModal.vue` and must be recorded in
[API.md](API.md) and [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).

## DNS

Point the `rdsarkar.com` A or CNAME record at whichever host you pick. Keep
`seo.url` in `data/cv.ts` in step with the real origin — the canonical tag and
every OG URL come from it, and a mismatch silently damages SEO and link
previews.

## Environment configuration

One optional variable, `NUXT_CONTACT_WEBHOOK_URL`, set in the **host's**
environment. Full detail in [ENVIRONMENT.md](ENVIRONMENT.md).

Never commit a `.env`; `.gitignore` already excludes it.

## Database deployment and migrations

None. There is no database, no migration step, no seed step, no backup
requirement for application data. See [DATABASE.md](DATABASE.md).

The only durable state anywhere is `rdsarkar:view-mode` in each visitor's
`localStorage`, which needs no deployment handling. Contact submissions are not
persisted — if the webhook is unset, they exist only in the server log, which
most platforms rotate away.

## Pre-deploy checklist

With CI in place, the first two items run automatically on every push. The rest
are still manual.


- [ ] `npm run typecheck` passes.
- [ ] `npm run build` succeeds.
- [ ] `npm run preview` serves and the boot sequence plays.
- [ ] `POST /api/hire` returns `{ ok: true, status: 201 }` against the build
      (skip on a static deploy — confirm the `mailto:` fallback instead).
- [ ] `seo.url` in `data/cv.ts` matches the origin being deployed to.
- [ ] `public/resume.pdf` is the current CV (it is the file behind the Résumé
      link in `socials`).
- [ ] `public/og.png` renders correctly in a link-preview debugger.
- [ ] No `.env` and no build output (`dist`, `.output`, `.nuxt`) is staged.
- [ ] GUI mode prints cleanly (`Ctrl+P`).

## Rollback

There is no database and no migration, so rollback is purely about which build
is being served — it is always safe and never lossy.

| Host | Rollback |
| --- | --- |
| **Cloudflare Pages (current)** | **Workers & Pages → rdsarkar → Deployments → ⋯ → Rollback.** Instant, no rebuild. Or `git revert <sha> && git push` to redeploy the reverted state. |
| Netlify / Render / Vercel-style | Redeploy the previous successful build from the host's deploy list. |
| VPS with systemd | Keep the previous `.output/` as `.output.prev/`, swap the directory back and `systemctl restart`. |
| Static | Re-upload the previous `.output/public`. |
| Any | `git revert` the offending commit and rebuild. |

Things to know when rolling back:

- **Content changes need a rebuild.** `data/cv.ts` is compiled into the bundle,
  so reverting CV text means a new build, not a config toggle.
- **`rdsarkar:view-mode` survives rollbacks.** If you ever rename or re-value
  that key, old browsers will hold the old value; `useViewMode.ts` ignores any
  value that is not exactly `'terminal'` or `'gui'`, so a stale key degrades to
  the default rather than breaking.
- **In-flight submissions are lost** during any restart, because nothing queues
  them. Accept this or add persistence deliberately.
- **Switching from a Node host to static hosting is a breaking change** for the
  contact form, not a rollback-safe move.

## Caching and CDN

Nothing project-specific is configured — no cache headers, no `routeRules`, no
`nitro.prerender` entries in `nuxt.config.ts`. Hashed assets under
`_nuxt/` are safe to cache immutably; the HTML is server-rendered per request
under the `node-server` preset. If you add cache rules, document them here.
