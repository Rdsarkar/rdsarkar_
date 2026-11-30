# docs/CI_CD.md — CI/CD, explained step by step

Your setup: domain at **Hostinger**, hosting on **Cloudflare (free)**, serving
`rdsarkar.com` and `www.rdsarkar.com`.

Two GitHub Actions workflows do the work. The split is the whole point:

| File | Runs on | What it does | Can it touch production? |
| --- | --- | --- | --- |
| `.github/workflows/ci.yml` | **every** branch + every PR | typecheck, build, verify output | **No.** Never. |
| `.github/workflows/deploy.yml` | **`main` only** | typecheck, build for Cloudflare, upload | Yes — this is production |

---

## Part 1 — The concepts, in plain terms

**CI (Continuous Integration)** = "did I break anything?" It runs on every
branch. It builds your code and tells you if it fails. It never publishes.

**CD (Continuous Deployment)** = "put it live." It runs only on `main`. It
builds and uploads to Cloudflare.

A **workflow** is a YAML file in `.github/workflows/`. GitHub reads it
automatically — there is nothing to install or register.

A **trigger** (`on:`) decides when a workflow runs. This is the mechanism that
gives you exactly what you asked for:

```yaml
# ci.yml — every branch
on:
  push:
    branches: ['**']

# deploy.yml — main and nothing else
on:
  push:
    branches: [main]
```

A **job** runs on a fresh, empty Ubuntu virtual machine that GitHub creates for
you and throws away afterwards. It starts with nothing — no code, no Node, no
`node_modules`. That is why every workflow begins by checking out the code and
installing Node.

A **secret** is an encrypted value you store in GitHub. The workflow reads it as
`${{ secrets.NAME }}`. It is write-only: you can set it and replace it, but you
cannot read it back out, and it is masked in logs.

---

## Part 2 — Your exact requirement, and how it is enforced

> "only main branch will deploy to server and another branch will be there as it is"

This is enforced in **four** independent places. You would have to defeat all
four to accidentally deploy a feature branch.

**Guard 1 — the trigger.** `deploy.yml` declares `branches: [main]`. When you
push to `feature/redesign`, GitHub reads the file, sees the branch does not
match, and never queues the job. Nothing runs. No minutes used.

**Guard 2 — the `if` condition.**

```yaml
if: github.ref == 'refs/heads/main'
```

This catches the one case Guard 1 does not: pressing the manual "Run workflow"
button while a different branch is selected. The job starts, immediately
evaluates false, and stops.

**Guard 3 — the GitHub Environment.** The job declares
`environment: production`. In **Settings → Environments → production** you can
add a *deployment branch rule* limiting it to `main`, and optionally *required
reviewers* so a deploy waits for your click. Secrets scoped to that environment
are unavailable to any run that does not satisfy the rule.

**Guard 4 — Cloudflare must be Direct Upload, not Git-connected.** ⚠️ **This is
the one that actually catches people.** See step 2 below. If you connect your
GitHub repo inside the Cloudflare dashboard, Cloudflare watches your repo
*itself* and builds **every branch** as a preview deployment, completely
ignoring these workflow files. Guards 1–3 become decoration.

### What happens to your other branches

Exactly what you asked: nothing. They sit in the repo. CI checks them so you
know they compile; that is all. Specifically:

```
git switch -c experiment
# ...push a completely different project...
git push origin experiment
```

→ `ci.yml` runs (typecheck + build). If the other project is not a Nuxt app the
CI run will **fail**, which is just a red tick on that branch — it changes
nothing about the live site. `deploy.yml` does not run. `rdsarkar.com` keeps
serving whatever is on `main`.

### One thing to be clear about

`main` **is** production. Whatever you push to `main` goes live, within about
two minutes. So if you want to park an unrelated project in this repo, put it on
a branch and leave `main` alone. Pushing a different project *to main* will
deploy that different project.

---

## Part 3 — Setup, step by step

Everything below is one-time setup. You have already got the two workflow files.

### Step 1 — Create a Cloudflare API token

1. Go to <https://dash.cloudflare.com/profile/api-tokens>
2. **Create Token** → find **Edit Cloudflare Workers** → **Use template**
   (there is no dedicated Pages template; this one includes Pages).
3. Under *Account Resources*, select your account.
4. Create it and **copy the token now** — Cloudflare shows it exactly once.

Minimum permission if you prefer to build it by hand:
`Account → Cloudflare Pages → Edit`.

### Step 2 — Create the Pages project as *Direct Upload*

This is Guard 4. Do not skip it.

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** tab →
   **Upload assets** (*not* "Connect to Git").
2. Name it **`rdsarkar`**. This must match `CF_PROJECT_NAME` in `deploy.yml`.
3. Upload anything to get past the wizard (an empty folder with an
   `index.html`); your first real deploy will replace it.

Direct Upload means Cloudflare has no idea your GitHub repo exists. The only way
anything reaches production is `wrangler pages deploy` from `deploy.yml`, which
only runs on `main`. That is precisely the guarantee you want.

> **Already connected it to Git?** Either delete the project and recreate it as
> Direct Upload, or go to **Settings → Builds → Branch control**, set the
> production branch to `main` and disable preview deployments. Direct Upload is
> the cleaner answer.

### Step 3 — Find your Account ID

Cloudflare dashboard → **Workers & Pages**. The **Account ID** is in the
right-hand sidebar. Copy it. (It is also in the URL:
`dash.cloudflare.com/<account-id>/...`)

### Step 4 — Put both values into GitHub

In your repo: **Settings → Secrets and variables → Actions → New repository
secret**. Add two:

| Secret name | Value |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | the token from step 1 |
| `CLOUDFLARE_ACCOUNT_ID` | the ID from step 3 |

Names must match exactly — `deploy.yml` reads them by name.

**Better, if you want Guard 3:** create **Settings → Environments → New
environment → `production`**, add a deployment branch rule for `main`, and add
the two secrets *there* instead of at repository level. Then the credentials
physically cannot be read by a run on another branch.

### Step 5 — Push

```bash
git add .github docs
git commit -m "Add CI/CD workflows"
git push origin main
```

Open the **Actions** tab. You will see `CI` and `Deploy` both run. Deploy takes
roughly 1–2 minutes and finishes with a `*.pages.dev` URL in the log.

### Step 6 — Point your domain at it

Your domain is at Hostinger, your hosting is Cloudflare. The clean way is to let
Cloudflare run DNS too — it is free, and it is the only way an apex domain
(`rdsarkar.com`, with no `www`) can point at Pages, because DNS does not allow a
CNAME on an apex record. Cloudflare solves this with CNAME flattening.

**6a. Add the site to Cloudflare**
1. Cloudflare dashboard → **Add a site** → `rdsarkar.com` → **Free** plan.
2. Cloudflare scans your existing records and shows you two nameservers, e.g.
   `xxx.ns.cloudflare.com` and `yyy.ns.cloudflare.com`.

**6b. Change the nameservers at Hostinger**
1. Hostinger → **Domains** → `rdsarkar.com` → **DNS / Nameservers**.
2. Choose **Change nameservers / Use custom nameservers**.
3. Replace Hostinger's with Cloudflare's two. Save.
4. Propagation is usually minutes, up to 24 hours. Cloudflare emails you when
   the zone goes active.

**6c. Attach both domains to the Pages project**
1. **Workers & Pages → rdsarkar → Custom domains → Set up a custom domain**.
2. Add `rdsarkar.com`. Accept the DNS record Cloudflare offers to create.
3. Add `www.rdsarkar.com` the same way.

Cloudflare issues the TLS certificate automatically. Both hostnames will serve
the site within a few minutes.

**6d. Make `www` redirect to the apex**

Your `seo.url` in `data/cv.ts` is `https://rdsarkar.com`, and the canonical tag
points there. Serving identical content on both hostnames splits your SEO, so
send `www` to the apex with a redirect:

**Rules → Redirect Rules → Create rule**
- Name: `www to apex`
- If: *Hostname* **equals** `www.rdsarkar.com`
- Then: **Dynamic** redirect, Status **301**, expression:
  ```
  concat("https://rdsarkar.com", http.request.uri.path)
  ```
- Preserve query string: on

### Step 7 — The contact form's webhook (optional)

`NUXT_CONTACT_WEBHOOK_URL` is read **at runtime by the Worker**, not at build
time. So it goes in Cloudflare, **not** in GitHub secrets:

**Workers & Pages → rdsarkar → Settings → Variables and Secrets** → add
`NUXT_CONTACT_WEBHOOK_URL` for the **Production** environment, as a *Secret*.
Redeploy for it to take effect.

Leave it unset and the endpoint just logs submissions to the Worker log, where
you will not see them unless you are tailing. Set it and enquiries get
delivered. See [INTEGRATIONS.md](INTEGRATIONS.md).

> **Not verified:** I confirmed the Cloudflare build compiles `/api/hire` into
> the worker, but I could not test a live submission against your Cloudflare
> account. After your first deploy, send yourself a test message through the form
> and confirm it arrives. Also note [KNOWN_ISSUES.md](KNOWN_ISSUES.md) A2 — if
> the webhook call fails, the submission is currently lost.

---

## Part 4 — What each workflow actually does, line by line

### `ci.yml` — the safety net

```yaml
on:
  push:
    branches: ['**']      # every branch
  pull_request:
    branches: [main]
```

`'**'` is a glob meaning every branch name, including nested ones like
`feature/a/b`. Note this means a PR from a branch in this same repo triggers two
runs (one for the push, one for the PR). That is normal and harmless; the
`pull_request` trigger earns its place if you ever take a PR from a fork.

```yaml
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true
```

Push twice quickly and the first run is cancelled. The group includes the branch
name, so your branches never cancel each other's runs.

The steps:

| Step | Why |
| --- | --- |
| `actions/checkout@v4` | the VM starts empty; this clones your code |
| `actions/setup-node@v4` with `node-version: '20'` | matches `NODE_VERSION` in `netlify.toml`; `cache: npm` reuses the npm cache between runs |
| `npm ci` | installs **exactly** what `package-lock.json` pins. `npm install` could resolve newer versions and make CI non-reproducible. Its `postinstall` runs `nuxt prepare`, which generates `.nuxt/tsconfig.json` — the next step needs that file to exist |
| `npm run typecheck` | `vue-tsc`. Currently your only automated check |
| `npm run build` | a real production build. Catches anything types alone miss |
| `test -f .output/server/index.mjs` | proves output was emitted rather than trusting an exit code |

Nothing is uploaded. Nothing is published. The VM is destroyed.

### `deploy.yml` — production

Identical start, then two things differ.

**The Cloudflare build:**

```yaml
- name: Build for Cloudflare Pages
  env:
    NITRO_PRESET: cloudflare-pages
  run: npm run build
```

Nuxt's server engine (Nitro) can target many hosts. By default your project
builds `node-server` output into `.output/`. `NITRO_PRESET=cloudflare-pages`
switches it to a Cloudflare Worker and writes **`dist/`** instead.

I set this as an environment variable in the workflow rather than in
`nuxt.config.ts` deliberately: your local `npm run build` keeps producing a
normal Node server, so `npm run preview` still works the way the README
describes. If you would rather make Cloudflare the permanent default, add
`nitro: { preset: 'cloudflare-pages' }` to `nuxt.config.ts` and drop the `env:`
block — then delete the stale `dist` symlink in your working copy first (see
Gotchas).

Verified output of that build:

```
dist/
  _worker.js/        the SSR worker — includes /api/hire
  _nuxt/             hashed JS and CSS
  _routes.json       tells Pages "serve static files from the CDN,
                     only invoke the worker for everything else"
  _headers           immutable cache headers for hashed assets
  favicon.svg  og.png  resume.pdf  robots.txt
```

**The upload:**

```yaml
- uses: cloudflare/wrangler-action@v3
  with:
    apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
    accountId: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
    command: pages deploy dist --project-name=rdsarkar --branch=main
```

`--branch=main` is what makes this a **production** deployment. Cloudflare
compares the value against the project's production branch; any other name would
create a throwaway preview on a `*.pages.dev` URL instead of updating
`rdsarkar.com`.

```yaml
concurrency:
  group: deploy-production
  cancel-in-progress: false
```

No ref in the group name — there is only one production, so two pushes in quick
succession queue rather than race. `cancel-in-progress: false` because killing a
deploy halfway is worse than waiting.

---

## Part 5 — Daily use

Normal feature work:

```bash
git switch -c add-blog-command
# edit composables/useCommands.ts
git commit -am "Add blog command"
git push origin add-blog-command      # CI runs. Nothing deploys.
```

Open a PR, see the green tick, merge to `main` → deploy fires automatically.

Or work directly on main if you prefer:

```bash
git switch main && git pull
# edit data/cv.ts
git commit -am "Update CV"
git push                              # CI + deploy. Live in ~2 minutes.
```

Remember: content lives in `data/cv.ts` and is compiled into the bundle, so
every CV text change needs this deploy cycle. There is no CMS.

### Rollback

Fastest, no rebuild: **Workers & Pages → rdsarkar → Deployments**, find the
previous good deployment, **⋯ → Rollback**. Instant.

Through git: `git revert <sha> && git push` — triggers a fresh deploy of the
reverted state.

### Deploying without a code change

**Actions → Deploy → Run workflow → branch: main**. Guard 2 rejects any other
branch selection.

---

## Part 6 — Gotchas specific to this repo

**The `dist` symlink.** Your working copy has `dist` as a symlink to
`.output/public`. The Cloudflare preset wants to write a real `dist/` directory,
so a *local* Cloudflare build would write through the symlink into the wrong
place. CI is unaffected — it is a fresh clone and `dist` is gitignored. If you
ever build the Cloudflare preset locally, `rm dist` first. Context in
[KNOWN_ISSUES.md](KNOWN_ISSUES.md) C11.

**`netlify.toml` is now inert.** It is still committed and still says
`publish = "dist"`. It is harmless — Netlify is the only thing that reads it —
but it is misleading now that you are on Cloudflare. Delete it when you are
confident the Cloudflare path works. I left it alone rather than removing it
without asking.

**There are no tests, so CI cannot catch logic errors.** `typecheck` and `build`
catch type errors, syntax errors and broken imports. They cannot catch a broken
Tab completion or a modal that will not close. The manual checklist in
[../TESTING.md](../TESTING.md) is still the real safety net. The highest-value
next step is unit tests on the pure functions (`resolve`, `complete`, and the
validation block in `hire.post.ts`) — all three are already written in a style
that makes them testable without a browser.

**No linter runs in CI**, because the project has no ESLint config. Code style
is currently maintained by hand; see [../CONVENTIONS.md](../CONVENTIONS.md).

**Free tier limits.** GitHub Actions is free and unlimited for public repos
(2,000 minutes/month if private — these workflows use ~2 minutes per run).
Cloudflare Pages free tier allows 500 builds/month, but you are not using
Cloudflare's builder at all — GitHub builds, wrangler only uploads — so that
limit does not apply to you. Worker requests on free tier are 100,000/day,
which a CV site will not approach.

---

## Part 7 — Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `Error: Project not found` | `CF_PROJECT_NAME` in `deploy.yml` does not match the Pages project | Rename one to match the other |
| `Authentication error [code: 10000]` | token wrong, expired, or lacks Pages Edit | Regenerate (step 1), update the secret |
| `A request to the Cloudflare API ... failed` with account errors | wrong `CLOUDFLARE_ACCOUNT_ID` | Re-copy from the Workers & Pages sidebar |
| CI fails at `npm ci` with a lockfile error | `package.json` and `package-lock.json` disagree | Run `npm install` locally, commit the updated lockfile |
| `typecheck` fails in CI but passes locally | stale local `.nuxt/` | `rm -rf .nuxt && npm ci && npm run typecheck` |
| Deploy succeeds but the site is unchanged | you deployed a preview, not production | Confirm `--branch=main` is present |
| Deploy ran on a branch that is not main | Cloudflare Git integration is connected | Convert to Direct Upload — step 2 / Guard 4 |
| Form returns 500 in production | webhook set but failing | [KNOWN_ISSUES.md](KNOWN_ISSUES.md) A2 |
| `www` shows the site instead of redirecting | redirect rule missing | Step 6d |
| Domain still resolves to Hostinger | nameservers not switched or not propagated | Re-check step 6b; allow up to 24h |

---

## Related

- [../DEPLOYMENT.md](../DEPLOYMENT.md) — build output, hosting options, rollback
- [../ENVIRONMENT.md](../ENVIRONMENT.md) — the one environment variable
- [../TESTING.md](../TESTING.md) — what CI does and does not cover
- [KNOWN_ISSUES.md](KNOWN_ISSUES.md) — C11 (the `dist` symlink), A2 (webhook loss)
- [../AGENTS.md](../AGENTS.md) — rule 16 (checks) and rule 19 (never deploy unasked)
