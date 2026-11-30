# docs/NEW_PROJECT_SETUP.md — CI/CD for a new project

A portable checklist for setting up CI and CD on a project that is **not** this
one. Written to be read on its own, without the conversation it came from.

**In a hurry? Read [QUICK_SETUP.md](QUICK_SETUP.md) instead** — one page, just
the steps. This file is the reference version, with the reasons and the edge
cases.

For this project's actual setup, see [CI_CD.md](CI_CD.md).

**The guide is in three parts:**

| Part | For |
| --- | --- |
| [Shared concepts](#shared-concepts) | read this first, whatever you are building |
| [Part A — Frontend](#part-a--frontend-projects) | websites, SPAs, static sites, JS full-stack apps |
| [Part B — Backend](#part-b--backend-projects) | APIs and servers, especially Go |
| [Part C — Both](#part-c--applies-to-both) | checklists, daily workflow, troubleshooting |

**Which part do I need?**

| What you are building | Part |
| --- | --- |
| A website, blog, portfolio, SPA | A |
| A Nuxt/Next/SvelteKit app, including its API routes | A |
| A standalone API, a Go service, a database-backed server | B |
| A frontend *and* a separate backend | A for one repo, B for the other |

> Note: a JS full-stack framework like Nuxt belongs in **Part A** even though it
> has server code. This project is exactly that — it serves a site *and* a
> `POST /api/hire` endpoint, all on Cloudflare Workers. The split here is not
> "does it have a server", it is "can Cloudflare run it".

---

# Shared concepts

## The one idea to remember

> **CI lives in your repo. CD lives in the host.**

| | Where it lives | How you set it up |
| --- | --- | --- |
| **CI** — checking the code | `.github/workflows/ci.yml` | copy one file |
| **CD** — putting it online | the host's dashboard | click some settings |

This is why CD cannot be copied between projects: there is no file to copy. You
recreate the settings each time. It is also why **nothing in your repository
records how your project is deployed** — which is the reason this file exists.

## What CD actually does

Three steps, always the same, whatever the project:

```
1. BUILD    turn source code into something runnable
2. UPLOAD   put it on the host
3. SERVE    the host responds to visitors
```

## The three questions

| Question | Example answer |
| --- | --- |
| Which branch is production? | `main` |
| What command builds it? | `npm run build` |
| Where does the build output land? | `dist` |

**Every host asks these** — Cloudflare, Netlify, Vercel, Render, Fly.io. Only
the wording changes. Learn the three questions and every host is familiar.

**If you do not know the output folder:** run the build on your own machine and
see which folder appears. That folder is the answer.

---

# Part A — Frontend projects

Websites, SPAs, static sites, and JS full-stack frameworks. **This is the easy
path** — Cloudflare's free tier handles all of it.

## A1 — CI

1. In the new project, create the folder `.github/workflows/`
2. Copy `.github/workflows/ci.yml` from this repository into it
3. Commit and push

Done. CI now runs on every branch and every pull request.

That file is deliberately portable. It assumes only that the project uses npm,
and runs `typecheck` and `build` with `--if-present`, so a project without those
scripts is skipped rather than failed. It looks for any of `.output`, `dist`,
`build`, `out`, `.next`, `.svelte-kit` as build output.

## A2 — CD on Cloudflare

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** tab →
   **Connect to Git**
2. Authorise GitHub if asked, then pick the repository
3. **Production branch:** `main`
4. **Build command** and **Build output directory** — see A3 below
5. **Settings → Variables and secrets** → add `NODE_VERSION` = `20`
   (matches what CI uses; without it the host picks its own version and you can
   get a green tick on GitHub but a failed build here)
6. ⚠️ **Settings → Builds → Branch control → Preview deployments: None**

**Step 6 matters.** By default Cloudflare builds *every* branch as a preview.
Previews cannot touch your production domain, so nothing is at risk — but you
burn build minutes and get URLs you did not ask for. Turning previews off means
only `main` is ever built.

## A3 — Build settings by framework

| Framework | Build command | Output directory |
| --- | --- | --- |
| Nuxt | `npm run build` | `dist` |
| Next.js | `npm run build` | `.next` |
| React / Vite | `npm run build` | `dist` |
| Vue CLI | `npm run build` | `dist` |
| Astro | `npm run build` | `dist` |
| SvelteKit | `npm run build` | `.svelte-kit/cloudflare` |
| Plain HTML/CSS | *(leave empty)* | `/` |
| Hugo (static, built by Go) | `hugo --minify` | `public` |

**Not verified:** these are the conventional defaults for each framework, not
values tested from this repository. Only the Nuxt row is confirmed — it is what
this project uses. Check the framework's own documentation if a build fails.

For Hugo, also set `HUGO_VERSION` (e.g. `0.128.0`) as an environment variable.
Hugo is written in Go, but it runs at *build* time and emits plain HTML, so
Cloudflare only ever serves files. It belongs here in Part A, not Part B.

---

# Part B — Backend projects

APIs and servers. **This is where the platform question bites**, so read B1
before choosing a host.

## B1 — The limit that decides everything

> **Cloudflare Workers run JavaScript and WebAssembly. Nothing else.**

There is no operating system underneath: no processes, no filesystem, no
listening on a port. A normal backend in another language cannot run there.

| Backend | Cloudflare Workers? |
| --- | --- |
| Node / JS API | ✅ yes |
| JS framework API routes (Nuxt, Next) | ✅ yes — that is Part A |
| **Go compiled to WASM** | ⚠️ yes, with real limits — see B3 |
| **Go `net/http` server** | ❌ no |
| Python / Django / FastAPI | ❌ no |
| Java, PHP, .NET, Ruby | ❌ no |

*(Cloudflare Containers exists and is newer; it may change this. Not evaluated
here.)*

## B2 — CI for Go

CI is the easy half. Create `.github/workflows/ci.yml` in the Go project with
this. It checks the code and never deploys — same contract as the npm one.

```yaml
name: CI

on:
  push:
    branches: ['**']
    tags-ignore: ['**']
  pull_request:
    branches: [main]
  workflow_dispatch:

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

permissions:
  contents: read

jobs:
  verify:
    name: vet + build + test
    runs-on: ubuntu-latest
    timeout-minutes: 10

    steps:
      - uses: actions/checkout@v4

      - name: Set up Go
        uses: actions/setup-go@v5
        with:
          go-version-file: go.mod   # follows whatever your module declares
          cache: true               # caches the module and build caches

      - name: Download modules
        run: go mod download

      - name: Check formatting
        run: |
          unformatted="$(gofmt -l .)"
          if [ -n "$unformatted" ]; then
            echo "::error::These files are not gofmt'd:"
            echo "$unformatted"
            exit 1
          fi

      - name: Vet
        run: go vet ./...

      - name: Build
        run: go build ./...

      - name: Test
        run: go test ./... -race -count=1
```

Each npm step and its Go equivalent:

| npm | Go |
| --- | --- |
| `actions/setup-node` | `actions/setup-go` |
| `npm ci` | `go mod download` |
| `npm run typecheck` | `go vet ./...` (the compiler is the typechecker) |
| `npm run build` | `go build ./...` |
| *(no tests — none exist)* | `go test ./...` — Go has a test runner built in, so **use it** |

`-race` catches data races and `-count=1` disables Go's test caching, so CI
always really runs the tests.

## B3 — CD for Go: three paths

Pick by what you actually built.

### Path 1 — a static site generated by Go (Hugo, Zola) ✅ easiest

Not really "Go on Cloudflare": the Go program runs at build time and emits HTML.
**This is a Part A project** — see A2 and A3. Nothing special needed.

### Path 2 — Go compiled to WebAssembly ⚠️ possible, a different world

Go targets WASM and Workers run WASM, so a Go Worker is genuinely possible. The
usual route is the community package `github.com/syumai/workers`, which gives
you a `workers.Serve(handler)` entry point close to a normal `http.Handler`.
TinyGo is the alternative compiler and produces much smaller binaries.

| Setting | Value |
| --- | --- |
| Build command | `GOOS=js GOARCH=wasm go build -o build/app.wasm .` |
| Output directory | `build` |

Plus a JS shim and a `wrangler` config pointing at the `.wasm` file.

**What you give up** — understand this before committing:

- No `net.Listen`, no TCP or UDP sockets. Outbound calls go through `fetch`.
- No real filesystem.
- Goroutines work, but the model is one request in, one response out. Long-
  running background work does not fit.
- Standard Go WASM binaries are **several MB**. Workers' free tier has a
  compressed size limit, so TinyGo is usually required, not optional.
- Cold starts are slower than plain JS.

**Not verified.** I have not built or deployed a Go WASM Worker from this
repository, and the tooling moves quickly. Treat the above as the shape of the
solution and follow the `syumai/workers` README for exact, current steps.

Honest advice: a fun and legitimate option for a small API, but **not** the
obvious choice for a normal Go backend. If you are reaching for Go because you
want goroutines, the standard library and a long-lived process, you are fighting
the platform.

### Path 3 — a normal Go HTTP server ✅ usually the right answer

A `net/http` server needs a real process and a port. Workers have neither. Use a
host that runs containers or processes:

| Host | Notes |
| --- | --- |
| **Fly.io** | deploys a Dockerfile; has a free allowance |
| **Render** | connects to Git like Cloudflare does; free tier sleeps when idle |
| **Railway** | similar, trial credit |
| **Google Cloud Run** | containers, scales to zero, generous free tier |
| **A VPS** | full control; you run the binary and a reverse proxy yourself |

The three questions are unchanged — which branch, what builds it, where the
output goes. Only the buttons differ. For a VPS, the systemd pattern in this
project's [../README.md](../README.md) applies directly: build the binary, run
it on a port, put nginx or Caddy in front for TLS.

## B4 — Keep Cloudflare in front of a backend hosted elsewhere

Choosing another host does **not** mean giving up Cloudflare.

Point your domain's DNS at the other host and leave the record **proxied**
(orange cloud). You then get Cloudflare's CDN, TLS, DDoS protection and WAF rate
limiting rules in front of a Go backend running anywhere.

```
visitor → Cloudflare (DNS, TLS, CDN, WAF) → your Go server on Fly.io / a VPS
```

A very common and sensible arrangement, and it means everything you learned
about the Cloudflare dashboard still applies.

> Related: a **grey cloud** (unproxied) record bypasses all of that and exposes
> your origin directly. If Cloudflare's security page warns about an
> "Unproxied CNAME record", that is what it means.

## B5 — Which path?

| What you are building | Go to |
| --- | --- |
| Blog or docs site built with Hugo | Part A |
| Small API, happy inside WASM limits | B3 path 2 |
| A real Go service, database, background jobs | B3 path 3 + B4 |
| Python, Java, PHP, .NET, Ruby backend | B3 path 3 + B4 |

---

# Part C — Applies to both

## Write the settings down

CD settings live in a dashboard, not in git. If the account were lost, nothing
in the repository would say how the project was built.

**Put the three answers in the new project's README.** A few lines is enough:

```md
## Deployment
Host: Cloudflare Pages, project `my-project`
Production branch: main (preview deployments disabled)
Build command: npm run build
Output directory: dist
Env: NODE_VERSION=20
```

## The checklist

```
NEW PROJECT

CI — in the repo (both frontend and backend):
  └── .github/workflows/ci.yml       ← copy it; npm version for frontend,
                                        Go version (B2) for a Go project

CD — FRONTEND, in Cloudflare:
  ├── Connect to Git → pick the repo
  ├── Production branch: main
  ├── Build command / Output directory  (see A3)
  ├── NODE_VERSION = 20
  └── Preview deployments: None       ← easy to forget

CD — BACKEND:
  ├── Is it JS or WASM?  → Cloudflare, as above
  └── Anything else?     → Fly.io / Render / Cloud Run / VPS  (B3)
                            then point proxied DNS at it      (B4)

Then:
  └── record those settings in the project's README
```

## Day-to-day, once set up

```bash
git switch -c dev          # first time only
# ...make changes...
git commit -am "what changed"
git push                   # CI runs. Nothing deploys.
```

Check the tick on the repo's **Actions** tab. Green?

```bash
git switch main
git merge dev
git push                   # ← this deploys
git switch dev
```

Two things worth understanding:

- **The host does not wait for the green tick.** CI and the deploy run side by
  side. Checking the tick before you merge is what makes CI protective — that is
  the whole point of working on a branch.
- **A broken build cannot take the site down.** The host runs its own build; if
  that fails, it refuses to replace the working version. You are protected from
  build failures automatically, but *not* from code that builds fine and is
  simply wrong — a typo in your content deploys happily.

## Troubleshooting

**Frontend / Cloudflare**

| Symptom | Likely cause |
| --- | --- |
| Build fails: "output directory not found" | wrong output directory — build locally and look |
| Build fails on a Node error | add `NODE_VERSION` |
| A branch got deployed | preview deployments still on (A2 step 6) |
| Two deploys per push | both a host Git integration *and* a GitHub Actions deploy workflow exist — use one, not both |
| CI fails at `npm ci` | `package.json` and `package-lock.json` disagree — run `npm install` and commit the lockfile |

**Backend / Go**

| Symptom | Likely cause |
| --- | --- |
| Go CI fails on formatting | run `gofmt -w .` and commit |
| Go CI passes locally, fails in CI | local Go version differs — `go-version-file: go.mod` fixes this |
| Go Worker rejected as too large | standard Go WASM binaries are multi-MB; build with TinyGo |
| Go app builds but will not start on Cloudflare | it is a `net/http` server — Workers cannot run one (B1) |

**Either**

| Symptom | Likely cause |
| --- | --- |
| CI does not run on a new branch | `ci.yml` is not on that branch; merge `main` into it |

## Related

- [CI_CD.md](CI_CD.md) — this project's actual setup, in detail
- [../DEPLOYMENT.md](../DEPLOYMENT.md) — build output and hosting alternatives
- [../AGENTS.md](../AGENTS.md) — rules for AI agents working in this repo
