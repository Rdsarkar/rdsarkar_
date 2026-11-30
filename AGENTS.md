# AGENTS.md — rules for AI coding agents

Instructions for any AI agent working in this repository. Read this file first,
then the documents it points at.

## What this project is

A single-page personal CV site for `rdsarkar.com`, built with Nuxt 3 (SSR),
Vue 3 Composition API, TypeScript and Tailwind CSS. It presents itself as a Go
program running in a terminal, with a plain "GUI" CV as an alternative view.

There is **no database**, **no user accounts**, **no authentication**, and **no
test suite**. Do not add documentation or code that implies otherwise.

Start with [PROJECT.md](PROJECT.md) and [ARCHITECTURE.md](ARCHITECTURE.md).

## Mandatory rules

### Before changing anything

1. **Read the relevant documentation first.** Match the task to a document:
   - content / wording → [docs/BUSINESS_LOGIC.md](docs/BUSINESS_LOGIC.md), `data/cv.ts`
   - a new command or shell behaviour → [docs/BUSINESS_LOGIC.md](docs/BUSINESS_LOGIC.md)
   - the contact endpoint → [API.md](API.md), [docs/SECURITY.md](docs/SECURITY.md)
   - structure, components, data flow → [ARCHITECTURE.md](ARCHITECTURE.md)
   - style and patterns → [CONVENTIONS.md](CONVENTIONS.md)
   - build / hosting → [DEPLOYMENT.md](DEPLOYMENT.md), [ENVIRONMENT.md](ENVIRONMENT.md)
2. **Inspect the existing implementation before modifying it.** Read the whole
   file, not just the lines you intend to touch. Components are small; there is
   no excuse for guessing.
3. **Never assume existing functionality should be replaced.** The terminal
   metaphor, the boot sequence, the `sudo hire rajdeep` easter egg and the
   `prefers-reduced-motion` handling are all deliberate. Extend, do not rewrite.
4. **Check [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md)** before reporting a
   problem as new.

### While changing things

5. **Preserve backward compatibility** unless explicitly told otherwise. In
   particular: the `POST /api/hire` request shape, the
   `rdsarkar:view-mode` `localStorage` key, the `/resume.pdf` path, and the
   public command names (`whoami`, `skills`, `experience`, `projects`,
   `contact`, `help`, `clear`) are a public contract.
6. **Follow the established patterns** in [CONVENTIONS.md](CONVENTIONS.md).
   Notably: all CV content lives in `data/cv.ts` and nowhere else; terminal
   output is built as `Segment[]`, never as raw HTML.
7. **Avoid new dependencies.** The project ships with five dev dependencies and
   zero runtime dependencies beyond Nuxt itself. Adding a package needs an
   explicit instruction from the user and a note in
   [DECISIONS.md](DECISIONS.md).
8. **Do not duplicate code.** Reuse `useTypewriter`, `useViewMode`,
   `useCommands` and the `Segment` helpers in `composables/useCommands.ts`.
9. **Never modify unrelated functionality.** Keep diffs scoped to the request.
10. **Never remove a feature, command, easter egg or CV entry without explicit
    permission**, even one that looks unused.

### Documentation duties

11. **Update documentation in the same change as the code.** Specifically:
    - API contract changed (`server/api/*`) → update [API.md](API.md)
    - data shape in `data/cv.ts` or `types/terminal.ts` changed → update
      [DATABASE.md](DATABASE.md) (it covers the static content model) and
      [ARCHITECTURE.md](ARCHITECTURE.md)
    - a command, workflow or rule changed → update
      [docs/BUSINESS_LOGIC.md](docs/BUSINESS_LOGIC.md) and, if the journey
      changed, [docs/USER_FLOWS.md](docs/USER_FLOWS.md)
    - a new third-party service → update
      [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md)
    - a new or changed env var → update [ENVIRONMENT.md](ENVIRONMENT.md) and
      `.env.example` (names only, never values)
    - build or hosting changed → update [DEPLOYMENT.md](DEPLOYMENT.md)
    - a security-relevant change → update [docs/SECURITY.md](docs/SECURITY.md)
12. **Record significant changes** in [CHANGELOG.md](CHANGELOG.md) under
    `Unreleased`.
13. **Record architectural decisions** in [DECISIONS.md](DECISIONS.md), marked
    as observed or inferred.
14. **Never invent documentation.** If you cannot verify something from the
    source, write `Not verified`.

### Verification duties

15. **Update tests when functionality changes.** There is currently no test
    suite (see [TESTING.md](TESTING.md)). If you add one, document how to run
    it there.
16. **Run the checks that exist** before reporting completion:
    ```bash
    npm run typecheck   # vue-tsc via nuxt typecheck — currently passes clean
    npm run build       # nitro build must succeed
    ```
    There is no linter and no test runner configured. Do not claim you ran one.
    These same two checks run in CI (`.github/workflows/ci.yml`) on every
    branch, and again in `deploy.yml` before any production deploy. If you
    change either workflow, verify the YAML parses before reporting done.
17. **Verify behaviour in the browser** for anything touching the typewriter,
    boot sequence, focus handling or print styles — these are not covered by
    types. `npm run dev` serves on <http://localhost:3000>.
18. **Report back**: list the files you modified, describe each change, and
    state the result of every check you ran, including failures.

### Hard limits

19. **Never commit, push, tag, or deploy without explicit authorization.**
    Note that **pushing to `main` deploys to production automatically** via
    `.github/workflows/deploy.yml`. Treat a push to `main` as a deploy, and get
    authorization for it as such. Never run `wrangler`, never touch the
    Cloudflare dashboard, and never modify the deploy workflow's guards
    (`on.push.branches`, the `if` condition, or `--branch=main`) without being
    asked to — they are what keep non-main branches out of production. See
    [docs/CI_CD.md](docs/CI_CD.md).
20. **Never put personal contact details into a third-party service.** The
    referees' phone numbers and email addresses are deliberately absent from
    this repository; do not add them (see `data/cv.ts` comment above
    `references`).
21. **Never commit `.env`.** `.gitignore` already excludes it; `.env.example`
    is the only env file that belongs in git.
22. **Do not commit build output.** `dist`, `.output`, `.nuxt` and `.nitro` are
    gitignored. Note that `dist` in this working copy is a local symlink to
    `.output/public`.

## Quick orientation

| I need to change… | Edit |
| --- | --- |
| any CV text, skills, jobs, projects, SEO strings, boot lines | `data/cv.ts` |
| the command set | `composables/useCommands.ts` |
| typing animation timing | `composables/useTypewriter.ts` (or the options passed in `components/TerminalShell.vue`) |
| keyboard handling, history, completion | `components/TerminalShell.vue` |
| the plain CV layout | `components/GuiCv.vue` |
| the contact form | `components/HireModal.vue` + `server/api/hire.post.ts` |
| colours, fonts, animations | `tailwind.config.js` + `assets/css/main.css` |
| meta tags, JSON-LD | `pages/index.vue` (per-page) and `nuxt.config.ts` (global `head`) |
| CI checks | `.github/workflows/ci.yml` |
| the production deploy | `.github/workflows/deploy.yml` (see [docs/CI_CD.md](docs/CI_CD.md)) |
