# Changelog

All notable changes to this project are recorded here.

Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
This project does not currently use semantic versioning — it is a continuously
deployed personal site with no releases. Entries are grouped by date of
deployment, or left under `Unreleased` until deployed.

---

## Historical entries have not been reconstructed

**No change history exists prior to 2026-11-29.** The repository contains a
single commit:

```
68221f2  2026-11-29  Add terminal-style CV site for rdsarkar.com
```

That commit introduced the entire application at once. There are no tags, no
branches, no release notes, no prior repository and no issue tracker available
from this working copy, so there is nothing reliable to reconstruct a history
from. No historical entries have been invented.

The entry below describes the state that commit established. It is a snapshot
derived from reading the code, not a record of incremental changes.

---

## [Unreleased]

### Added
- **CI/CD via GitHub Actions** (2026-11-30):
  - `.github/workflows/ci.yml` — runs `npm ci`, `npm run typecheck` and
    `npm run build` on **every branch** and every pull request, then asserts
    the build output exists. Never deploys.
  - `docs/QUICK_SETUP.md` — a one-page version of the below: answer "can
    Cloudflare run my code?", then follow either the FRONTEND or BACKEND steps.
    Steps only, no reasoning, for use while actually setting a project up.
  - `docs/NEW_PROJECT_SETUP.md` — a portable checklist for setting up CI/CD on
    a *different* project, split into **Shared concepts**, **Part A —
    Frontend**, **Part B — Backend** and **Part C — Both**, with a routing
    table at the top. Shared: the CI-lives-in-the-repo / CD-lives-in-the-host
    split and the three questions every host asks. Part A: copying `ci.yml`,
    Cloudflare Pages setup, build settings per framework. Part B: the
    JavaScript/WebAssembly-only limit of Workers, a complete `setup-go` CI
    workflow, and three CD paths for Go — Hugo static output, Go compiled to
    WASM, and a normal `net/http` server on another host with Cloudflare
    proxying in front of it. Part C: writing the dashboard settings down, the
    checklist, the daily branch workflow and troubleshooting tables grouped by
    frontend/backend.
  - `docs/CI_CD.md` — step-by-step setup (connecting the repo to Cloudflare
    Pages, build settings, branch control, Hostinger → Cloudflare nameservers,
    apex + `www` custom domains, the `www` → apex redirect, the runtime webhook
    variable), a line-by-line explanation of `ci.yml`, daily usage, rollback,
    repo-specific gotchas and a troubleshooting table.
  - Deployment itself is **Cloudflare Pages' Git integration**, configured in
    the Cloudflare dashboard rather than in this repository. A
    `.github/workflows/deploy.yml` using `wrangler` was written and removed the
    same day, before ever running — the two approaches are mutually exclusive
    and the owner chose the one they already maintain. See `DECISIONS.md` 29.
- Documentation set: `AGENTS.md`, `PROJECT.md`, `ARCHITECTURE.md`,
  `CONVENTIONS.md`, `DATABASE.md`, `API.md`, `TESTING.md`, `ENVIRONMENT.md`,
  `DEPLOYMENT.md`, `DECISIONS.md`, this file, and `docs/` containing
  `BUSINESS_LOGIC.md`, `USER_FLOWS.md`, `INTEGRATIONS.md`, `SECURITY.md`,
  `KNOWN_ISSUES.md`, plus root pointer files for the five `docs/` documents
  (2026-11-30). No application code was modified.

### Changed
- The `experience` command's description is now derived from `data/cv.ts`
  (`${profile.yearsExperience} years, ${experience.length} role(s)`, with
  pluralisation) instead of the hard-coded `'4 years, 3 roles'`, which claimed
  three roles when the CV lists one. Renders as "4 years, 1 role" and cannot
  drift again. Closes `docs/KNOWN_ISSUES.md` B1; A1 resolved as an owner
  decision to keep the figure at 4.
- `.github/workflows/ci.yml` is now **portable**: it can be copied into any
  npm project unchanged. `typecheck` and `build` run with `--if-present` so a
  missing script is skipped rather than failed; npm caching is enabled only
  when a lockfile exists; install falls back to `npm install` with a warning
  when there is no lockfile; and the output check looks for the common build
  directories instead of Nuxt's specific layout. `public` is excluded from that
  list because it is a source directory in Nuxt and Vite projects.

### Added
- **Rate limiting on `POST /api/hire`** — 3 submissions per IP per 60 seconds,
  counted before the body is read, returning 429 with a `retry-after: 60`
  header. The client address comes from `CF-Connecting-IP`, falling back to
  `X-Forwarded-For`. In-memory and therefore per-isolate, so it stops a naive
  flood but not a distributed one; a Cloudflare WAF rule is the durable answer.
  Closes `docs/KNOWN_ISSUES.md` A3 (partly).

### Removed
- `netlify.toml` — inert since the site moved to Cloudflare; only Netlify ever
  read it. Closes `docs/KNOWN_ISSUES.md` C11 and C11b. Nitro still has a
  `netlify` preset if you ever move back; see `DEPLOYMENT.md`.
- `CV_RAJDEEP.pdf` — **byte-identical** to `public/resume.pdf` (confirmed with
  `cmp`), referenced by nothing in code. 120 KB stored twice with nothing
  keeping the copies in step. `public/resume.pdf` is now the single source.
  Closes `docs/KNOWN_ISSUES.md` C10.
- The five one-line pointer files at the repository root — `SECURITY.md`,
  `BUSINESS_LOGIC.md`, `USER_FLOWS.md`, `INTEGRATIONS.md`, `KNOWN_ISSUES.md`.
  They held no content, only a link to the real file in `docs/`. Those five
  documents now live only in `docs/`.

### Fixed
- **A failing contact webhook no longer loses the enquiry.** The outbound
  `$fetch` is wrapped in `try/catch`; on failure the submission is written to
  the log and the client still receives 200, instead of a 500 with the message
  discarded. Closes `docs/KNOWN_ISSUES.md` A2.
- `.gitignore` now excludes `.wrangler/`, which the Cloudflare build generates
  at the repository root. Without it, `git status` offered to commit build
  output. `ENVIRONMENT.md` updated to match.

### Changed
- `DEPLOYMENT.md`, `TESTING.md`, `AGENTS.md`, `DECISIONS.md`,
  `docs/SECURITY.md` and `docs/KNOWN_ISSUES.md` updated to reflect that CI/CD
  now exists and that the host is confirmed as Cloudflare Pages. No application
  code was modified.
- `AGENTS.md` rule 19 now states that **pushing to `main` deploys to
  production** via Cloudflare, and forbids adding a GitHub Actions deploy
  workflow alongside it.

### Fixed
- Nothing. Issues found during the documentation review are catalogued in
  [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) and left unfixed.

---

## 2026-11-29 — initial implementation

Established by commit `68221f2`. Reconstructed from the source, not from commit
history.

### Added
- Nuxt 3 application (SSR enabled), Vue 3 Composition API, TypeScript,
  Tailwind CSS. Zero runtime dependencies.
- Single route, `pages/index.vue`, with `app.vue` providing the CRT overlay
  layers.
- Fake `go run rajdeep.go` boot sequence — 14 authored lines with per-line
  pacing, click-to-skip (`components/TerminalBoot.vue`, `bootSequence` in
  `data/cv.ts`).
- Interactive shell: 12 commands (`whoami`, `skills`, `experience`, `projects`,
  `contact`, `help`, `clear`, plus hidden `gui`, `ls`, `neofetch`, `go`,
  `exit`), 7 aliases, command history with `↑`/`↓`, Tab completion on unique
  prefixes, `Ctrl+L` clear and `Ctrl+C` interrupt
  (`components/TerminalShell.vue`, `composables/useCommands.ts`).
- Queue-driven typewriter animation with per-line `instant` and `gapMs`
  overrides and a lossless `skip()` (`composables/useTypewriter.ts`).
- Command chips so no typing is required (`components/CommandChips.vue`).
- Terminal ⇄ GUI mode switch persisted to `localStorage` under
  `rdsarkar:view-mode` (`composables/useViewMode.ts`,
  `components/ModeToggle.vue`).
- Plain, printable CV view with timeline, project cards, education and
  references (`components/GuiCv.vue`) plus print styles in
  `assets/css/main.css`.
- `skills` rendered as a syntax-coloured Go `struct` with `json:` tags derived
  from field names.
- `sudo hire rajdeep` easter egg (also `hire`, `hire me`, and a GUI button):
  auth theatre, 110-piece confetti burst, contact modal
  (`components/ConfettiBurst.vue`, `components/HireModal.vue`).
- `POST /api/hire` — validates the submission, then forwards it to
  `NUXT_CONTACT_WEBHOOK_URL` if set, or logs it (`server/api/hire.post.ts`).
- Contact form with a four-state machine, focus trap, Escape-to-close and an
  unconditional pre-filled `mailto:` fallback.
- CRT treatment: scanlines, vignette, cyan bloom and a slow flicker, all
  disabled or reduced under `prefers-reduced-motion`.
- SEO: title template, description, author, theme-color, full Open Graph and
  Twitter card tags, canonical URL and `Person` JSON-LD built from the content
  module (`pages/index.vue`).
- Visually hidden full CV in the server HTML for crawlers and screen readers
  (`components/SeoContent.vue`).
- All content centralised in `data/cv.ts`: profile, 7 skill groups, 1 role,
  6 projects, 3 education entries, 2 references (names and titles only),
  5 social links, SEO strings and the boot sequence.
- Shared types in `types/terminal.ts`.
- Project palette, font stacks, shadow and keyframes in `tailwind.config.js`.
- Static assets: `public/resume.pdf`, `public/og.png`, `public/favicon.svg`,
  `public/robots.txt`. Source document `CV_RAJDEEP.pdf` at the repository root.
- `netlify.toml` (Node 20) and `.env.example`.
- `README.md` with setup, feature notes, a layout map, instructions for adding
  a command, and deployment guidance including a systemd unit.

### Known at the time of writing
- `profile.yearsExperience` is `4` while the employment dates run from
  September 2021 — flagged as an open decision in `README.md`.
- No test suite, no linter, no CI. *(CI/CD added later — see Unreleased.)*
- See [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) for the full inventory.

---

## How to maintain this file

- Add an entry under `Unreleased` in the same change as the code. This is
  [AGENTS.md](AGENTS.md) rule 12.
- Use the Keep a Changelog groups: `Added`, `Changed`, `Deprecated`,
  `Removed`, `Fixed`, `Security`.
- Write for someone who has not read the diff. Name the user-visible effect,
  then the file.
- Move `Unreleased` under a dated heading when it goes live.
- Record *why* in [DECISIONS.md](DECISIONS.md), not here. This file records
  *what*.
- Do not add entries for documentation-only typo fixes.
