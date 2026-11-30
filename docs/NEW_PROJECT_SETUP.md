# docs/NEW_PROJECT_SETUP.md — CI/CD for a new project

A portable checklist for setting up CI and CD on a project that is **not** this
one. Written to be read on its own, without the conversation it came from.

For this project's actual setup, see [CI_CD.md](CI_CD.md).

---

## The one idea to remember

> **CI lives in your repo. CD lives in the host.**

| | Where it lives | How you set it up |
| --- | --- | --- |
| **CI** — checking the code | `.github/workflows/ci.yml` | copy one file |
| **CD** — putting it online | the host's dashboard (Cloudflare, etc.) | click some settings |

This is why CD cannot be copied between projects: there is no file to copy. You
recreate the settings each time. It is also why **nothing in your repository
records how your site is deployed** — which is the reason this file exists.

---

## What CD actually does

Three steps, always the same, whatever the project:

```
1. BUILD    turn source code into files a browser (or server) can use
2. UPLOAD   put those files on the host
3. SERVE    the host shows them to visitors
```

A connected host does all three. It only needs three answers from you.

## The three questions

| Question | Example answer |
| --- | --- |
| Which branch is production? | `main` |
| What command builds it? | `npm run build` |
| Where does the build output land? | `dist` |

Every host asks these — Cloudflare, Netlify, Vercel, Render. Only the wording
changes.

**If you do not know the output folder:** run the build on your own machine and
see which folder appears. That folder is the answer.

---

## Part 1 — CI (two minutes)

1. In the new project, create `.github/workflows/`
2. Copy `.github/workflows/ci.yml` from this repository into it
3. Commit and push

Done. CI now runs on every branch and every pull request.

That file is deliberately portable. It assumes only that the project uses npm,
and runs `typecheck` and `build` with `--if-present`, so a project without
those scripts is skipped rather than failed. It checks for any of `.output`,
`dist`, `build`, `out`, `.next`, `.svelte-kit` as build output.

**If the project is not npm-based** (Go, Python, Rust…), the file is a starting
point, not a drop-in. Only the `checkout` step survives; replace the install,
typecheck and build steps with that language's equivalents.

---

## Part 2 — CD on Cloudflare

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** tab →
   **Connect to Git**
2. Authorise GitHub if asked, then pick the repository
3. **Production branch:** `main`
4. **Build command** and **Build output directory** — see the table below
5. **Settings → Variables and secrets** → add `NODE_VERSION` = `20`
   (matches what CI uses; without it the host picks its own version and you can
   get a green tick on GitHub but a failed build here)
6. ⚠️ **Settings → Builds → Branch control → Preview deployments: None**

**Step 6 matters.** By default Cloudflare builds *every* branch as a preview.
Previews cannot touch your production domain, so nothing is at risk — but you
burn build minutes and get URLs you did not ask for. Turning previews off means
only `main` is ever built.

### Build settings by project type

| Project | Build command | Output directory |
| --- | --- | --- |
| Nuxt | `npm run build` | `dist` |
| Next.js | `npm run build` | `.next` |
| React / Vite | `npm run build` | `dist` |
| Vue CLI | `npm run build` | `dist` |
| Astro | `npm run build` | `dist` |
| SvelteKit | `npm run build` | `.svelte-kit/cloudflare` |
| Plain HTML/CSS | *(leave empty)* | `/` |
| **Go — Hugo static site** | `hugo --minify` | `public` |
| **Go — WASM Worker** | `GOOS=js GOARCH=wasm go build -o build/app.wasm .` | `build` |
| **Go — HTTP server** | ❌ not possible on Cloudflare — see [Go projects](#go-projects) | — |

**Not verified:** these are the conventional defaults for each framework, not
values tested from this repository. Only the Nuxt row is confirmed — it is what
this project uses. Check the framework's own documentation if a build fails.

---

## ⚠️ Cloudflare runs JavaScript and WebAssembly — nothing else

That covers any website or JS application. It does **not** cover a normal
backend written in another language, because there is no operating system
underneath: no processes, no filesystem, no listening on a port.

Go is the interesting exception, because Go compiles to WebAssembly. See
[Go projects](#go-projects) below.

| Project | Cloudflare Pages/Workers? |
| --- | --- |
| Any website, SPA, static site | ✅ yes |
| Node/JS API | ✅ yes |
| Static site built by a Go tool (Hugo) | ✅ yes — the output is just HTML |
| **Go compiled to WASM** | ⚠️ yes, with real limits — see below |
| **Go `net/http` server** | ❌ no |
| Python / Django / FastAPI | ❌ no |
| Java, PHP, .NET, Ruby | ❌ no |

For those, use a host that runs containers or plain processes — a VPS, Fly.io,
Render, Railway or Google Cloud Run. **The three questions are identical**; only
the buttons differ. A VPS additionally needs you to run the process yourself
(see the systemd unit in this project's [../README.md](../README.md)) and put a
reverse proxy in front.

*(Cloudflare Containers exists and is newer; it may change this. Not evaluated
here.)*

---

## Go projects

Go needs its own section because **CI is easy and CD is the hard part.**

### CI for Go

Create `.github/workflows/ci.yml` in the Go project with this. It is the
equivalent of the npm one: it checks the code and never deploys.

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
          go-version: '1.23'   # or: go-version-file: go.mod
          cache: true          # caches the module and build caches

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

Differences from the npm workflow worth knowing:

| npm | Go |
| --- | --- |
| `actions/setup-node` | `actions/setup-go` |
| `npm ci` | `go mod download` |
| `npm run typecheck` | `go vet ./...` (the compiler is the typechecker) |
| `npm run build` | `go build ./...` |
| *(no tests here)* | `go test ./...` — Go has a test runner built in, so **use it** |

`go-version-file: go.mod` is usually better than pinning a version: the
workflow then follows whatever your `go.mod` declares.

`-race` catches data races and `-count=1` disables Go's test caching, so CI
always really runs the tests.

### CD for Go — pick the path that matches what you built

**Path 1 — a static site generated by Go (Hugo, Zola…)** ✅ *easiest*

This is not really "Go on Cloudflare" — the Go program runs at build time and
emits plain HTML. Cloudflare just serves files.

| Setting | Value |
| --- | --- |
| Build command | `hugo --minify` |
| Output directory | `public` |
| Env | `HUGO_VERSION` = e.g. `0.128.0` |

Works perfectly on the free tier. Nothing special needed.

**Path 2 — Go compiled to WebAssembly** ⚠️ *possible, but a different world*

Go can target WASM, and Workers run WASM, so a Go Worker is genuinely possible.
The usual route is the community package `github.com/syumai/workers`, which
provides a `workers.Serve(handler)` entry point so you can write something close
to a normal `http.Handler`. TinyGo is the alternative compiler and produces much
smaller binaries.

Rough shape:

```bash
GOOS=js GOARCH=wasm go build -o ./build/app.wasm .
# plus a JS shim and a wrangler config that points at it
```

**What you give up** — this is the part to understand before committing to it:

- No `net.Listen`, no TCP or UDP sockets. Outbound calls go through `fetch`.
- No real filesystem.
- Goroutines and the Go scheduler work, but the Workers model is one request in,
  one response out — long-running background work does not fit.
- Standard Go WASM binaries are **large** (several MB). Workers' free tier has a
  compressed size limit, so TinyGo is often required rather than optional.
- Cold starts are slower than plain JS.

**Not verified.** I have not built or deployed a Go WASM Worker from this
repository, and the tooling moves quickly. Treat the above as the shape of the
solution, and follow the `syumai/workers` README for current, exact steps.

My honest advice: this is a fun and legitimate option for a small API, but it is
**not** the obvious choice for a normal Go backend. If you are reaching for Go
because you want goroutines, the standard library and a long-lived process, you
are fighting the platform.

**Path 3 — a normal Go HTTP server** ✅ *what you actually want, just not on Cloudflare*

A `net/http` server needs a real process and a port. Cloudflare Workers has
neither. Use a host that runs containers or processes:

| Host | Notes |
| --- | --- |
| **Fly.io** | deploys a Dockerfile; has a free allowance |
| **Render** | connects to Git like Cloudflare does; free tier sleeps when idle |
| **Railway** | similar, trial credit |
| **Google Cloud Run** | containers, scales to zero, generous free tier |
| **A VPS** | full control; you run the binary and a reverse proxy yourself |

The three questions are unchanged — which branch, what builds it, where the
output goes — only the buttons differ. For a VPS, the systemd pattern in this
project's [../README.md](../README.md) applies directly: build the binary, run
it on a port, put nginx or Caddy in front for TLS.

**You can still keep Cloudflare in front of it.** Point your domain's DNS at the
other host and leave the record proxied (orange cloud). You then get
Cloudflare's CDN, TLS, DDoS protection and WAF rate limiting rules in front of a
Go backend running elsewhere. This is a very common and sensible arrangement.

### Which path?

| What you are building | Path |
| --- | --- |
| Blog or docs site built with Hugo | 1 — Cloudflare, trivially |
| Small API, happy to work within WASM limits | 2 — Cloudflare, with effort |
| A real Go service, database, background jobs | 3 — another host, Cloudflare in front |

---

## Part 3 — Write the settings down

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

---

## The checklist

```
NEW PROJECT

CI — in the repo:
  └── .github/workflows/ci.yml          ← copy the file, commit, push

CD — in Cloudflare:
  ├── Connect to Git → pick the repo
  ├── Production branch: main
  ├── Build command: <depends on framework>
  ├── Output directory: <depends on framework>
  ├── NODE_VERSION = 20
  └── Preview deployments: None          ← easy to forget

Then:
  └── record those settings in the project's README
```

---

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

Two things worth understanding about this:

- **The host does not wait for the green tick.** CI and the deploy run side by
  side. Checking the tick before you merge is what makes CI protective — that
  is the whole point of working on a branch.
- **A broken build cannot take the site down.** The host runs its own build; if
  that fails, it refuses to replace the working version. You are protected from
  build failures automatically, but *not* from code that builds fine and is
  simply wrong — a typo in your content will deploy happily.

---

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| Build fails: "output directory not found" | wrong output directory — build locally and look |
| Build fails on a Node error | add `NODE_VERSION` |
| A branch got deployed | preview deployments still on |
| Two deploys per push | both a host Git integration *and* a GitHub Actions deploy workflow exist — use one, not both |
| CI does not run on a new branch | `ci.yml` is not on that branch; merge `main` into it |
| CI fails at `npm ci` | `package.json` and `package-lock.json` disagree — run `npm install` and commit the lockfile |
| Go CI fails on formatting | run `gofmt -w .` and commit |
| Go CI passes locally, fails in CI | local Go version differs — use `go-version-file: go.mod` |
| Go Worker rejected as too large | standard Go WASM binaries are multi-MB; build with TinyGo |
| Go app builds but will not start on Cloudflare | it is a `net/http` server — Workers cannot run one, see path 3 |

---

## Related

- [CI_CD.md](CI_CD.md) — this project's actual setup, in detail
- [../DEPLOYMENT.md](../DEPLOYMENT.md) — build output and hosting alternatives
- [../AGENTS.md](../AGENTS.md) — rules for AI agents working in this repo
