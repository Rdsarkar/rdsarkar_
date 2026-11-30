# Quick setup — one page

Just the steps. Reasons and edge cases are in
[NEW_PROJECT_SETUP.md](NEW_PROJECT_SETUP.md).

**First, answer one question:**

> Can Cloudflare run my code? It runs **JavaScript only**.

| Your project | Go to |
| --- | --- |
| Website, React, Vue, Nuxt, Next, Vite, Astro, Hugo | 👉 **FRONTEND** |
| Nuxt/Next app that also has API routes | 👉 **FRONTEND** |
| Go, Python, Java, PHP, .NET server | 👉 **BACKEND** |

---

# FRONTEND

## 1. CI — copy one file

```
your-project/
└── .github/
    └── workflows/
        └── ci.yml        ← copy from this repo
```

Commit and push. CI now runs on every branch. **Done.**

## 2. CD — click in Cloudflare

1. **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
2. Pick your repo
3. Production branch: `main`
4. Build command + Output directory:

| Framework | Build command | Output |
| --- | --- | --- |
| Nuxt | `npm run build` | `dist` |
| Next.js | `npm run build` | `.next` |
| React / Vite / Vue / Astro | `npm run build` | `dist` |
| Hugo | `hugo --minify` | `public` |
| Plain HTML | *(empty)* | `/` |

5. **Settings → Variables** → add `NODE_VERSION` = `20`
6. **Settings → Builds → Branch control → Preview deployments: None**

**Done.** Push to `main` and it deploys.

> Don't know your output folder? Run `npm run build` on your laptop and see
> which folder appears. That's it.

---

# BACKEND

## 1. CI — copy this file

Same place: `.github/workflows/ci.yml`. For **Go**, use the workflow in
[NEW_PROJECT_SETUP.md § B2](NEW_PROJECT_SETUP.md#b2--ci-for-go).

It runs: `gofmt` → `go vet` → `go build` → `go test`

Commit and push. **Done.**

## 2. CD — ⚠️ not Cloudflare

**Cloudflare cannot run a Go server.** No processes, no ports.

Use one of these instead:

| Host | Good for |
| --- | --- |
| **Fly.io** | Dockerfile, free allowance |
| **Render** | connects to Git like Cloudflare; free tier sleeps |
| **Google Cloud Run** | containers, generous free tier |
| **A VPS** | full control |

Each asks the **same three questions**: which branch, what builds it, where the
output goes.

## 3. Put Cloudflare in front anyway ⭐

```
visitor → Cloudflare (TLS, CDN, DDoS, WAF) → your Go server on Fly.io
```

In Cloudflare DNS, point your domain at the other host and keep the record
**proxied (orange cloud)**.

You keep every Cloudflare feature. Your Go server just lives elsewhere.

---

# Every day (both)

```bash
git switch dev
# ...make changes...
git commit -am "what changed"
git push                   # CI runs. Nothing deploys.
```

Check the tick → **https://github.com/Rdsarkar/rdsarkar_/actions**

Green ✅?

```bash
git switch main
git merge dev
git push                   # ← this deploys
git switch dev
```

**Red ❌?** Stay on `dev` and fix it. `main` is untouched, your site keeps running.

---

# Two things to know

- **Nothing waits for your green tick.** The host deploys as soon as `main`
  changes. Checking the tick *before* you merge is what protects you.
- **A broken build can't take your site down.** The host refuses to replace a
  working version with one that failed to build. But a *typo* builds fine — and
  deploys.

---

# Write it down

Cloudflare settings are **not** in git. Put them in the new project's README:

```md
## Deployment
Host: Cloudflare Pages, project `my-project`
Branch: main (previews off)
Build: npm run build
Output: dist
Env: NODE_VERSION=20
```
