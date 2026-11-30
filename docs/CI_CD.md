# docs/CI_CD.md — CI/CD, explained step by step

Your setup: domain at **Hostinger**, hosting on **Cloudflare Pages** (free),
serving `rdsarkar.com` and `www.rdsarkar.com`.

There are two halves, and they are deliberately separate:

| Half | Who runs it | Trigger | What it does |
| --- | --- | --- | --- |
| **CI** — checking | GitHub Actions (`.github/workflows/ci.yml`) | **every** branch + every PR | typecheck, build, verify output. **Never deploys.** |
| **CD** — deploying | **Cloudflare Pages Git integration** | **`main` only** (once configured) | builds and publishes to rdsarkar.com |

GitHub checks your code. Cloudflare publishes it. Neither can do the other's
job, which is exactly what you want.

> **Decision (2026-11-30):** deployment is handled by Cloudflare's own Git
> integration rather than a GitHub Actions deploy workflow. A
> `.github/workflows/deploy.yml` existed briefly and was removed — running both
> would mean two builds racing on every push to `main`. See
> [../DECISIONS.md](../DECISIONS.md) decision 29.

---

## Part 1 — The concepts, in plain terms

**CI (Continuous Integration)** = "did I break anything?" Runs on every branch.
Builds your code and tells you if it fails. Publishes nothing.

**CD (Continuous Deployment)** = "put it live." Runs only for `main`. Cloudflare
watches your GitHub repo and rebuilds the site when `main` changes.

A **workflow** is a YAML file in `.github/workflows/`. GitHub reads it
automatically — nothing to install or register.

**A workflow only runs on branches that contain the file.** GitHub reads the
workflow from the branch being pushed. This is why `ci.yml` must end up on
`main`: every new branch you create from `main` then inherits it automatically.

A **job** runs on a fresh, empty Ubuntu VM that GitHub creates and destroys. It
starts with nothing — no code, no Node. That is why every workflow begins by
checking out code and installing Node.

---

## Part 2 — Your requirement, and how it is enforced

> "only main branch will deploy to server and another branch will be there as it is"

**Setting the production branch is not enough on its own.** By default,
Cloudflare also builds every *other* branch as a "preview deployment" on a
random `*.pages.dev` URL. Your live site is never at risk — previews cannot
touch `rdsarkar.com` — but you would be burning build minutes and creating URLs
you did not ask for.

Two settings give you exactly what you asked for:

| Setting | Value | Effect |
| --- | --- | --- |
| Production branch | `main` | only `main` publishes to rdsarkar.com |
| Preview deployments | **None** | other branches are not built at all |

Configured in **Pages project → Settings → Builds & deployments → Branch
control**. Step 4 below.

### What happens to your other branches

Exactly what you asked: nothing.

```
git switch -c experiment
# ...push a completely different project...
git push origin experiment
```

→ GitHub Actions CI runs (typecheck + build). If that other project is not a
Nuxt app, CI fails — a red ✗ on that branch, which changes nothing about the
live site. Cloudflare ignores the branch entirely. `rdsarkar.com` keeps serving
whatever is on `main`.

### One thing to be clear about

`main` **is** production. Whatever you push to `main` goes live within a couple
of minutes. If you want to park an unrelated project in this repo, put it on a
branch and leave `main` alone. Pushing a different project *to main* deploys
that different project.

---

## Part 3 — Setup, step by step

One-time setup. You already have `ci.yml`.

### Step 1 — Get `ci.yml` onto `main`

Until this is merged, CI only runs on the branch that holds the file. Merging it
to `main` makes every future branch inherit it.

```bash
git switch main
git merge docs/documentation-and-cicd
git push
```

### Step 2 — Connect the repo to Cloudflare Pages

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** tab →
   **Connect to Git**.
2. Authorise GitHub if asked, then pick the **`rdsarkar_`** repository.
3. Production branch: **`main`**.

### Step 3 — Build settings

Cloudflare detects Nuxt and usually fills these in. Confirm they read:

| Field | Value |
| --- | --- |
| Framework preset | `Nuxt` (or `None`) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | *(leave empty)* |

Add one environment variable, under **Settings → Variables and Secrets**:

| Name | Value | Why |
| --- | --- | --- |
| `NODE_VERSION` | `20` | matches the version CI uses |

**You do not need `NITRO_PRESET`.** Verified against your installed nitropack
2.14: Cloudflare sets `CF_PAGES=1` during its build, `std-env` reports the
provider as `cloudflare_pages`, and Nitro's preset resolver falls back to that
provider when no preset is named (`_resolve.mjs`, `kebabCase(name) || provider`).
Nuxt therefore produces a Cloudflare Worker automatically, and `/api/hire` is
compiled into it — your contact form keeps working.

### Step 4 — Turn off preview deployments ⚠️

This is the setting that enforces your branch requirement.

**Settings → Builds & deployments → Branch control**
- Production branch: `main`
- Preview deployments: **None**

Without this, every branch you push gets built.

### Step 5 — Point your domain at it

Your domain is at Hostinger, your hosting is Cloudflare. Let Cloudflare run DNS
too — it is free, and it is the only way a bare domain (`rdsarkar.com`, no
`www`) can point at Pages, because DNS forbids a CNAME on an apex record.
Cloudflare solves this with CNAME flattening.

**5a. Add the site to Cloudflare**
1. Dashboard → **Add a site** → `rdsarkar.com` → **Free** plan.
2. Cloudflare shows you two nameservers, e.g. `xxx.ns.cloudflare.com`.

**5b. Change the nameservers at Hostinger**
1. Hostinger → **Domains** → `rdsarkar.com` → **DNS / Nameservers**.
2. **Change nameservers / Use custom nameservers**.
3. Replace Hostinger's with Cloudflare's two. Save.
4. Usually minutes, up to 24 hours. Cloudflare emails you when it is active.

**5c. Attach both domains to the Pages project**
1. **Workers & Pages → your project → Custom domains → Set up a custom domain**.
2. Add `rdsarkar.com`. Accept the DNS record Cloudflare offers.
3. Add `www.rdsarkar.com` the same way.

TLS certificates are issued automatically.

**5d. Redirect `www` to the bare domain**

`seo.url` in `data/cv.ts` is `https://rdsarkar.com` and the canonical tag points
there. Serving the same content on both hostnames splits your SEO.

**Rules → Redirect Rules → Create rule**
- If: *Hostname* **equals** `www.rdsarkar.com`
- Then: **Dynamic**, status **301**, expression:
  ```
  concat("https://rdsarkar.com", http.request.uri.path)
  ```
- Preserve query string: on

### Step 6 — The contact form's webhook (optional)

`NUXT_CONTACT_WEBHOOK_URL` is read **at runtime by the Worker**, so it goes in
Cloudflare:

**Workers & Pages → your project → Settings → Variables and Secrets** → add
`NUXT_CONTACT_WEBHOOK_URL` to the **Production** environment as a *Secret*, then
redeploy.

Leave it unset and submissions only reach the Worker log. Set it and enquiries
get delivered. See [INTEGRATIONS.md](INTEGRATIONS.md).

> **Not verified:** the Cloudflare build was confirmed to compile `/api/hire`
> into the worker, but a live submission was never tested against your account.
> After the first deploy, send yourself a test message and confirm it arrives.
> Also note [KNOWN_ISSUES.md](KNOWN_ISSUES.md) A2 — if the webhook call fails,
> the submission is currently lost.

### Step 7 — Security freebies

Two free-tier toggles worth switching on, no code change:

- **SSL/TLS → Edge Certificates → Always Use HTTPS**
- **Enable HSTS**

---

## Part 4 — What `ci.yml` actually does, line by line

```yaml
on:
  push:
    branches: ['**']      # every branch
  pull_request:
    branches: [main]
```

`'**'` is a glob meaning every branch name, including nested ones like
`feature/a/b`. A PR from a branch in this same repo therefore triggers two runs
(one push, one PR). Harmless; the `pull_request` trigger earns its place if you
ever accept a PR from a fork.

```yaml
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true
```

Push twice quickly and the first run is cancelled. The group includes the branch
name, so branches never cancel each other.

| Step | Why |
| --- | --- |
| `actions/checkout@v4` | the VM starts empty; this clones your code |
| `actions/setup-node@v4`, `node-version: '20'` | caching is enabled only when a lockfile exists (`hashFiles('package-lock.json') != '' && 'npm' || ''`), because the cache key is built from it |
| install | `npm ci` when `package-lock.json` exists — installs **exactly** what it pins, unlike `npm install` which may resolve newer versions. Falls back to `npm install` with a warning annotation if there is no lockfile. In this project `postinstall` runs `nuxt prepare`, generating `.nuxt/tsconfig.json`, which the next step needs |
| `npm run --if-present typecheck` | `vue-tsc`. `--if-present` means a project without the script is skipped, not failed |
| `npm run --if-present build` | a real production build; catches what types alone miss |
| output check | proves a build produced something rather than trusting an exit code. Looks for `.output`, `dist`, `build`, `out`, `.next`, `.svelte-kit`. Skipped entirely when no `build` script is defined |

### It is portable on purpose

This single file can be copied into any npm project and will work. It assumes
only that npm is used and that `npm run build` builds the project *if* such a
script exists.

`public` is deliberately **absent** from the output-directory list: in Nuxt and
Vite projects it is a *source* directory that always exists, so including it
would make the check pass even when the build produced nothing. (This was found
by testing the logic, not by reading it.)

To reuse it: create `.github/workflows/ci.yml` in the other project. That one
file is the whole of CI — nothing else is needed. Note that **CD is not in the
repository at all**; it lives in the Cloudflare dashboard, so a different
project needs its own Cloudflare project and its own build settings.

Note this builds the **`node-server`** output into `.output/`, because
`CF_PAGES` is not set on a GitHub runner. That is fine — CI is proving the code
compiles, not producing the artifact that ships. Cloudflare builds the real one.

Nothing is uploaded. Nothing is published. The VM is destroyed.

---

## Part 5 — Daily use

Feature work:

```bash
git switch -c add-blog-command
# edit composables/useCommands.ts
git commit -am "Add blog command"
git push origin add-blog-command      # CI runs. Nothing deploys.
```

Open a PR, see the green tick, merge to `main` → Cloudflare deploys
automatically.

Straight to main:

```bash
git switch main && git pull
# edit data/cv.ts
git commit -am "Update CV"
git push                              # CI + deploy. Live in ~2 minutes.
```

Content lives in `data/cv.ts` and is compiled into the bundle, so every CV text
change needs this cycle. There is no CMS.

### Rollback

**Workers & Pages → your project → Deployments**, find the previous good one,
**⋯ → Rollback**. Instant, no rebuild.

Or `git revert <sha> && git push` to deploy the reverted state.

---

## Part 6 — Gotchas specific to this repo

**Do not add a GitHub Actions deploy workflow.** Cloudflare's Git integration is
already watching `main`. A second deployer would mean two builds racing on every
push. If you ever want to switch, remove the Git integration first.

**The `dist` symlink.** Your working copy has `dist` as a symlink to
`.output/public`. Cloudflare's build wants a real `dist/` directory. CI and
Cloudflare are both unaffected — they start from a fresh clone and `dist` is
gitignored — but if you ever build the Cloudflare preset *locally*, `rm dist`
first. Context in [KNOWN_ISSUES.md](KNOWN_ISSUES.md) C11.

**`netlify.toml` has been deleted** (2026-11-30). It was inert once the site
moved to Cloudflare, and only Netlify ever read it. If you ever move back, Nitro
still has a `netlify` preset — see [../DEPLOYMENT.md](../DEPLOYMENT.md).

**CI cannot catch logic errors**, because there are no tests. `typecheck` and
`build` catch type errors, syntax errors and broken imports. They cannot catch a
broken Tab completion or a modal that will not close. The manual checklist in
[../TESTING.md](../TESTING.md) is still the real safety net. The highest-value
next step is unit tests on the pure functions (`resolve`, `complete`, and the
validation block in `hire.post.ts`) — all three are written in a style that
makes them testable without a browser.

**No linter runs in CI**, because the project has no ESLint config. Style is
maintained by hand; see [../CONVENTIONS.md](../CONVENTIONS.md).

**Free tier limits.** GitHub Actions is free and unlimited for public repos
(~2 minutes per run). Cloudflare Pages free tier allows **500 builds/month** —
with preview deployments off, only `main` consumes them, so you will not come
close. Worker requests are 100,000/day, which a CV site will not approach.

---

## Part 7 — Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Cloudflare build fails: "output directory not found" | output directory is not `dist` | Settings → Builds → set it to `dist` |
| Cloudflare build fails on a Node error | wrong Node version | add `NODE_VERSION=20` env var |
| A branch got deployed | preview deployments still on | Step 4 |
| Two deploys per push | a GitHub Actions deploy workflow was re-added | delete it; keep only `ci.yml` |
| CI fails at `npm ci` with a lockfile error | `package.json` and `package-lock.json` disagree | `npm install` locally, commit the lockfile |
| `typecheck` fails in CI but passes locally | stale local `.nuxt/` | `rm -rf .nuxt && npm ci && npm run typecheck` |
| CI does not run on a new branch | `ci.yml` is not on that branch | merge `main` into it |
| Form returns 500 in production | webhook set but failing | [KNOWN_ISSUES.md](KNOWN_ISSUES.md) A2 |
| `www` shows the site instead of redirecting | redirect rule missing | Step 5d |
| Domain still resolves to Hostinger | nameservers not switched or not propagated | Re-check step 5b; allow up to 24h |

---

## Related

- [../DEPLOYMENT.md](../DEPLOYMENT.md) — build output, hosting options, rollback
- [../ENVIRONMENT.md](../ENVIRONMENT.md) — environment variables
- [../TESTING.md](../TESTING.md) — what CI does and does not cover
- [KNOWN_ISSUES.md](KNOWN_ISSUES.md) — C11c (deploy config not in git), A2 (webhook loss)
- [../DECISIONS.md](../DECISIONS.md) — decisions 28 and 29
- [../AGENTS.md](../AGENTS.md) — rule 19 (never deploy unasked)
