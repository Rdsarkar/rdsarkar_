# PROJECT.md — overview

## Purpose

A personal CV / portfolio site for Rajdeep Sarkar, published at
`https://rdsarkar.com`. It is a single-page web app that presents the CV as if
it were a Go program running in a terminal, with a conventional, printable CV
available as a second view.

The audience is recruiters and hiring managers, so every interactive feature has
a non-interactive fallback: clickable command chips instead of typing, a plain
GUI mode instead of the terminal, a PDF résumé, and a `mailto:` link instead of
the contact form.

## Main features

All verified in source.

| Feature | Where |
| --- | --- |
| Fake `go run rajdeep.go` boot sequence, click-to-skip | `components/TerminalBoot.vue`, `bootSequence` in `data/cv.ts` |
| Interactive shell with 12 commands, aliases, history, Tab completion, Ctrl+L / Ctrl+C | `components/TerminalShell.vue`, `composables/useCommands.ts` |
| Character-by-character typing animation with a print queue | `composables/useTypewriter.ts` |
| Clickable command chips so nobody has to type | `components/CommandChips.vue` |
| Terminal ⇄ GUI mode switch, persisted in `localStorage` | `composables/useViewMode.ts`, `components/ModeToggle.vue` |
| Plain, scrollable, print-friendly CV | `components/GuiCv.vue`, print rules in `assets/css/main.css` |
| `skills` rendered as a syntax-coloured Go `struct` | `skillsCmd()` in `composables/useCommands.ts` |
| `sudo hire rajdeep` easter egg → confetti + contact modal | `hireCmd()`, `components/ConfettiBurst.vue`, `components/HireModal.vue` |
| Contact form posting to a Nitro endpoint, with `mailto:` fallback | `components/HireModal.vue`, `server/api/hire.post.ts` |
| CRT treatment (scanlines, vignette, cyan bloom, flicker), disabled under `prefers-reduced-motion` | `app.vue`, `assets/css/main.css` |
| SEO: meta tags, Open Graph, Twitter card, canonical URL, `Person` JSON-LD | `pages/index.vue` |
| Full CV in the server HTML for crawlers and screen readers | `components/SeoContent.vue` |
| Served PDF résumé | `public/resume.pdf` |

## Technology stack

| Layer | Choice | Version (from `package-lock.json`) |
| --- | --- | --- |
| Framework | Nuxt | 3.21.11 (`^3.14.1592` in `package.json`) |
| UI | Vue 3, Composition API with `<script setup>` | 3.5.46 |
| Language | TypeScript | 5.9.3 |
| Styling | Tailwind CSS via `@nuxtjs/tailwindcss` | 3.4.19 / 6.14.0 |
| Server runtime | Nitro (bundled with Nuxt), `h3` handlers | nitropack 2.14.0, h3 1.15.11 |
| Type checking | `vue-tsc` via `nuxt typecheck` | 2.2.12 |
| Node | 20 (pinned in `netlify.toml`) | — |

There are **no runtime dependencies** in `package.json` — only the five dev
dependencies above. Fonts (JetBrains Mono, Inter) are loaded from Google Fonts
at runtime; see [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).

## Scripts

From `package.json`:

```bash
npm run dev         # nuxt dev — http://localhost:3000
npm run build       # nuxt build — Nitro server build into .output/
npm run generate    # nuxt generate — static output into .output/public/
npm run preview     # nuxt preview — serve the build
npm run typecheck   # nuxt typecheck — vue-tsc
# postinstall runs `nuxt prepare` automatically
```

No `lint` or `test` script exists. See [TESTING.md](TESTING.md).

## User types and roles

There is **one** kind of user: an anonymous public visitor. There is no sign-up,
no login, no session, no role, and no permission system anywhere in this
codebase.

The site *describes* a role-based access control system, but that is CV content
about work done elsewhere (`projects[0]` in `data/cv.ts`, "Role Based Access
Management"). It is not implemented here. Do not confuse the two.

The only distinction the app itself makes is a presentation preference:

| "Role" | Meaning | Mechanism |
| --- | --- | --- |
| Terminal visitor | default view | `mode === 'terminal'` |
| GUI visitor | plain CV view | `mode === 'gui'`, persisted under `rdsarkar:view-mode` |

## High-level capabilities

- Render the full CV server-side (SSR enabled in `nuxt.config.ts`).
- Drive a scripted, skippable boot animation client-side.
- Dispatch typed commands to pure functions that return styled line data.
- Accept one `POST` submission, validate it, and either log it or forward it to
  a configured webhook.
- Nothing else. There is no persistence, no scheduling, no email sending from
  this app, no analytics and no payments.

## Documentation index

Root:

| File | Covers |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Rules for AI coding agents. **Read first.** |
| [PROJECT.md](PROJECT.md) | This file — overview, stack, features, users |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Structure, components, data flow, lifecycle, patterns |
| [CONVENTIONS.md](CONVENTIONS.md) | Naming, style, component structure, state and error patterns |
| [DATABASE.md](DATABASE.md) | Why there is no database, and the static content model |
| [API.md](API.md) | The one endpoint, in full |
| [TESTING.md](TESTING.md) | No suite exists; what verification does, plus a manual checklist |
| [ENVIRONMENT.md](ENVIRONMENT.md) | The one env var, config files, dev setup |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Build, hosting options, DNS, rollback |
| [docs/CI_CD.md](docs/CI_CD.md) | **CI/CD setup and explanation.** Branch policy, Cloudflare Pages, DNS, secrets |
| [DECISIONS.md](DECISIONS.md) | Technical decisions, marked observed or inferred |
| [CHANGELOG.md](CHANGELOG.md) | Initialised; no history reconstructed |
| [README.md](README.md) | The author-facing quick start (predates this set; kept as-is) |

[docs/](docs/) — see [docs/README.md](docs/README.md):

| File | Covers |
| --- | --- |
| [docs/BUSINESS_LOGIC.md](docs/BUSINESS_LOGIC.md) | Rules, workflows, derived values |
| [docs/USER_FLOWS.md](docs/USER_FLOWS.md) | Visitor journeys and navigation |
| [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) | Fonts, webhook, and what is *not* integrated |
| [docs/SECURITY.md](docs/SECURITY.md) | Security posture and limitations |
| [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) | Bugs, debt, unverified areas |
| [docs/CI_CD.md](docs/CI_CD.md) | GitHub Actions workflows, Cloudflare Pages, branch policy |
| [docs/QUICK_SETUP.md](docs/QUICK_SETUP.md) | One-page CI/CD setup for a new project: frontend and backend |
| [docs/NEW_PROJECT_SETUP.md](docs/NEW_PROJECT_SETUP.md) | The detailed version, with reasons and edge cases |

The five `docs/` files also have one-line pointer stubs at the root
(`/SECURITY.md`, `/BUSINESS_LOGIC.md`, `/USER_FLOWS.md`, `/INTEGRATIONS.md`,
`/KNOWN_ISSUES.md`) so they are findable from either place.
