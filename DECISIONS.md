# DECISIONS.md

Architectural and technical decisions, each marked **Observed** (directly
evidenced by code, config or a comment in the repository) or **Inferred**
(a reading of why, consistent with the code but not stated anywhere).

No decision history has been reconstructed — there is a single commit
(`68221f2`, 2026-11-29, "Add terminal-style CV site for rdsarkar.com") and no
ADR directory, issue tracker or design notes in the repository. Dates and
sequence for these decisions are therefore unknown. Nothing below is invented
history; each entry is a statement about the current implementation.

---

## 1. Nuxt 3 with SSR, not a static site generator or SPA

**Observed.** `ssr: true` in `nuxt.config.ts:7`; a Nitro server route exists at
`server/api/hire.post.ts`; `package.json` keeps both `build` and `generate`
scripts.

**Consequence**: the contact endpoint only exists on a server deploy. `generate`
is documented as a supported fallback with a known degradation
([DEPLOYMENT.md](DEPLOYMENT.md)).

**Inferred rationale**: SSR gives crawlable HTML for a document whose whole
purpose is to be found and read, and Nitro gives one server route without
standing up a separate backend.

## 2. All content in a single typed module, `data/cv.ts`

**Observed.** The file's own header comment states it:

> Single source of truth for every piece of content on the site. Edit this file
> only -- components read from here.

Three independent renderers (`useCommands.ts`, `GuiCv.vue`, `SeoContent.vue`)
plus `TerminalBoot.vue`, `pages/index.vue` and `app.vue` import from it. The
README repeats the rule.

**Consequence**: content edits need no component changes, but they do need a
rebuild. Two places violate the rule today (`pages/index.vue:86-87` hard-codes
"REST APIs" and "PostgreSQL" — see
[docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) B4).

**Inferred rationale**: the owner edits their own CV; a single file with types
is the lowest-friction way to do that without a CMS.

## 3. No CMS, no database, no runtime content fetch

**Observed.** Zero runtime dependencies in `package.json`; no database driver,
no ORM, no migrations, no content env var. See [DATABASE.md](DATABASE.md).

**Inferred rationale**: one author, one document, infrequent changes. A
database would add operational cost and a failure mode for no benefit.

## 4. Terminal output is data (`Segment[]`), never HTML

**Observed.** `types/terminal.ts` defines `Segment { t, tone?, href? }`;
`TerminalLine.vue` maps tones to Tailwind classes and interpolates `{{ seg.t }}`.
There is no `v-html` anywhere in the repository.

**Consequence**: the terminal has no XSS surface — a command cannot inject
markup even deliberately. Styling survives a partial character-by-character
reveal, because `sliceSegments()` clips within a segment.

**Inferred rationale**: both properties fall out of the same choice, and the
reveal animation requires it — you cannot safely slice a half-written HTML
string.

## 5. Commands are pure functions returning declarative effects

**Observed.** `CommandSpec.run: () => CommandResult` with
`effect?: 'clear' | 'gui' | 'hire' | 'noop'`. Every command builder in
`useCommands.ts` only reads `data/cv.ts` and returns data; `TerminalShell.run()`
is the sole place that acts on an effect.

**Consequence**: commands are unit-testable without a DOM, and no command can
reach into app state. [CONVENTIONS.md](CONVENTIONS.md) encodes this as a rule.

## 6. A registry array as the command API

**Observed.** `registry: CommandSpec[]` in `useCommands()`, with `hidden` and
`aliases` flags; the README documents adding a command as appending one object.

**Consequence**: extension is a one-object change. The cost is three
hand-maintained parallel lists — `registry`, the `chips` array, and `help`'s
literal "also:" line — which have already drifted
([docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) B2).

## 7. Easter-egg precedence: `sudo hire rajdeep` is matched before generic `sudo`

**Observed.** The ordering in `resolve()` (`useCommands.ts:310-313`) carries the
comment `// easter egg, matched before the generic sudo handler`.

**Consequence**: the order of those three regex tests is load-bearing.
Reordering silently breaks the conversion path.

## 8. Hidden commands are excluded from both `help` and Tab completion

**Observed.** `helpCmd()` filters `!c.hidden`; `names()` — the source for
`complete()` — filters identically. So `g<Tab>` does not complete `gui`.

**Inferred rationale**: an easter egg that tab-completes is not an easter egg.
The cost is that `go` and `exit` are entirely undiscoverable; whether that is
intended is an open question for the owner.

## 9. Two view modes rather than one compromise design

**Observed.** `useViewMode` with `'terminal' | 'gui'`; `GuiCv.vue` is a complete
second rendering of the same data; three separate affordances lead to it (the
toggle, a prose link, the `gui` command).

**Inferred rationale**: the gimmick is the differentiator but is also a risk
with a non-technical recruiter. Shipping both removes the gamble instead of
compromising the terminal.

## 10. `localStorage` for mode persistence, accepting an SSR flash

**Observed.** `useViewMode.ts` reads `rdsarkar:view-mode` inside `onMounted`
under `import.meta.client`, validates the value strictly, and wraps every access
in `try/catch` with the comment `/* private mode: ignore */`.

**Consequence**: a returning GUI visitor sees terminal mode for one frame
([docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) A4). A cookie would have avoided
it and been readable server-side.

**Inferred rationale**: `localStorage` needs no cookie banner, no server
plumbing and no consent consideration — a reasonable trade for one frame on a
CV site.

## 11. `useState` instead of a store library

**Observed.** One shared state atom, created by
`useState<ViewMode>('view-mode', …)`. No Pinia, no Vuex, nothing in
`package.json`.

**Inferred rationale**: one piece of shared state does not justify a store.
[CONVENTIONS.md](CONVENTIONS.md) records this as a standing rule.

## 12. Zero runtime dependencies

**Observed.** `package.json` has no `dependencies` key at all — only five
`devDependencies` (`nuxt`, `tailwindcss`, `@nuxtjs/tailwindcss`, `typescript`,
`vue-tsc`). Confetti, the typewriter, the focus trap, the modal and the webhook
call are all hand-written rather than pulled from npm.

**Consequence**: a tiny supply-chain surface and no dependency churn, at the
cost of maintaining ~150 lines that a library would have provided.
[AGENTS.md](AGENTS.md) rule 7 makes adding a dependency an explicit decision.

## 13. A `console.info` fallback instead of requiring a webhook

**Observed.** `server/api/hire.post.ts:43-45` and the JSDoc above the handler:

> By default it only logs the submission to the server console. Set
> NUXT_CONTACT_WEBHOOK_URL … and the payload is forwarded there.

**Consequence**: the site works with zero configuration, but an operator who
never reads the config has visitor PII in their logs and no delivery
([docs/SECURITY.md](docs/SECURITY.md)).

**Inferred rationale**: no required configuration means no broken deploy.

## 14. A provider-agnostic webhook rather than an email SDK

**Observed.** The payload includes a top-level pre-formatted `text` field
alongside the structured fields; `.env.example` names "Slack, Discord, Zapier,
Formspree…".

**Consequence**: no SMTP credentials, no email dependency, and the operator
chooses the destination. But only Slack's shape is actually matched — Discord
expects `content` ([docs/INTEGRATIONS.md](docs/INTEGRATIONS.md)).

## 15. `mailto:` as the failure path for the contact form

**Observed.** `HireModal.vue:15-27` builds a pre-filled `mailto:` from the form
state; it is offered unconditionally beside the submit button and again in the
error state. The README names it explicitly.

**Inferred rationale**: a recruiter who cannot reach you is the one failure that
matters. This also makes a static deploy viable, since the endpoint simply does
not exist there.

## 16. Validation duplicated client and server rather than shared

**Observed.** The same three rules and the identical email regex appear in
`HireModal.vue:29-34` and `hire.post.ts:11, 28`.

**Consequence**: known drift risk, recorded as technical debt.

**Inferred rationale**: a shared schema would mean a validation dependency
(see decision 12) or a hand-rolled module for three rules.

## 17. Truncate-then-validate, with bounds before any use

**Observed.** `hire.post.ts:23-26` applies
`.toString().trim().slice(0, n)` to every field before the validation test.

**Consequence**: over-long input is silently clipped rather than rejected, and
the outbound webhook payload is capped at roughly 4.4 KB.

**Inferred rationale**: bounding first makes the handler safe against a large
body regardless of what validation then decides.

## 18. A visually hidden full CV for crawlers and screen readers

**Observed.** `components/SeoContent.vue` carries its own explanatory comment:

> Terminal mode paints its content with JavaScript, so crawlers and screen
> readers would otherwise see an empty page. This renders the whole CV into the
> server HTML, visually hidden.

**Consequence**: the content is always in the HTML, independent of the
animation. The deliberate asymmetry: `references` are excluded from it,
appearing only in GUI mode and the `experience` command.

## 19. Referees' contact details deliberately withheld

**Observed.** The comment above `references` in `data/cv.ts:190-193`:

> Referees' phone numbers and email addresses are deliberately left out of the
> public site. Share them privately when an employer asks.

`experienceCmd()` prints `contact details on request`; `GuiCv.vue` prints
"Contact details on request." The README repeats it.

**Consequence**: a privacy commitment to third parties.
[AGENTS.md](AGENTS.md) rule 20 makes it a hard limit for future agents.

## 20. Motion is opt-out in both CSS and JavaScript

**Observed.** `assets/css/main.css:79-91` stops the flicker, halves the
scanlines and collapses all animation/transition durations;
`useTypewriter.ts:58-60` reveals every line instantly and zeroes inter-line
gaps under the same query.

**Inferred rationale**: a CSS-only implementation would still have made a
reduced-motion visitor wait for the typing animation, which is the part that
actually delays reading.

**Known gap**: the JS half reads the query once at setup and does not react to
later changes (C4).

## 21. Desktop-only autofocus

**Observed.** `focusInput()` in `TerminalShell.vue:40-42` focuses only when
`window.matchMedia('(min-width: 640px)').matches`.

**Inferred rationale**: autofocusing on a phone opens the keyboard over the
content. Mobile visitors are served by the command chips instead — which is
also why `CommandChips.vue` exists at all.

## 22. Tailwind utilities, with hand-written CSS reserved for what they cannot do

**Observed.** No `<style>` block in any component. `assets/css/main.css` holds
only the CRT overlays, the caret, scrollbar styling, confetti keyframes and
print rules. The project palette, fonts, shadow and keyframes are centralised in
`tailwind.config.js`.

**Consequence**: one place to change the look, no per-component style drift.

## 23. A monospace-dependent custom caret

**Observed.** The native caret is hidden (`caret-transparent`) and replaced by a
positioned `<span>` at `left: ${input.length}ch` (`TerminalShell.vue:181-187`),
with a glow and its own blink keyframes.

**Consequence**: the caret can be styled to match the CRT aesthetic, but it
depends on a monospace font and on `input.length` — so it will misplace with a
proportional fallback font or with composed/IME input.

## 24. Flat `components/`, no `layouts/`

**Observed.** Ten components, no subdirectories, no `layouts/` directory (though
`tailwind.config.js:7` globs for one). Grouping is carried by the `Terminal*`
name prefix.

**Inferred rationale**: at ten components, directories cost more than they
return.

## 25. `compatibilityDate` pinned to `2024-11-01`

**Observed.** `nuxt.config.ts:3`. The installed Nuxt is 3.21.11 while
`package.json` declares `^3.14.1592`.

**Consequence**: Nitro keeps the behaviour of that date even as the installed
version advances. Raising it is a deliberate act with behavioural implications,
not housekeeping.

## 26. `node-server` as the default preset, with the host free to override

**Observed.** No `nitro.preset` in `nuxt.config.ts`; a local build reports
`"preset": "node-server"` in `.output/nitro.json`. `netlify.toml` declares
`publish = "dist"`, which only matches the auto-detected `netlify` preset.

**Consequence**: the same source deploys to a VPS, Netlify or static hosting
with no code change — but the config looks wrong to anyone reading it locally
([docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) C11).

## 27. No test suite and no linter — CI exists, but has nothing to run

**Observed.** Absence of any test file, runner, config, or `test`/`lint` script.
The only automated checks are `npm run typecheck` and `npm run build`.

**Changed 2026-11-30**: CI now exists (`.github/workflows/ci.yml`) and runs
those two checks on every branch, so the checks are at least *enforced*. The
absence of tests and a linter is unchanged.

**Consequence**: the gap is still the top technical debt item in
[docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md), and [TESTING.md](TESTING.md)
carries a manual checklist in its place.

**Inferred rationale**: a single-author CV site shipped quickly. Recorded as a
decision, not an endorsement — decisions 4 and 5 were made in a way that keeps
the logic testable whenever someone chooses to test it.

## 28. Cloudflare Pages as the host, deployed from GitHub Actions

**Observed.** Confirmed by the owner on 2026-11-30: domain at Hostinger,
hosting on Cloudflare free tier, DNS for `rdsarkar.com` and
`www.rdsarkar.com`.

**Observed detail**: no preset is configured anywhere, and none is needed.
Cloudflare's builder sets `CF_PAGES=1`; `std-env` reports the provider as
`cloudflare_pages`; Nitro's `_resolve.mjs` falls back to the provider when no
preset is named (`kebabCase(name) || provider`). Verified against nitropack
2.14: the resulting build outputs `dist/` with `_worker.js/`, and `/api/hire`
compiles into the worker.

**Consequences**:
- The contact endpoint keeps working — Cloudflare Pages runs the SSR worker, so
  this is *not* the static-hosting degradation described in
  [DEPLOYMENT.md](DEPLOYMENT.md).
- Local `npm run build` and CI still produce a `node-server` build, because
  `CF_PAGES` is absent outside Cloudflare — so `npm run preview` and the
  README's instructions remain accurate. CI therefore proves the code compiles
  but does not build the artifact that actually ships.
- `netlify.toml` is now inert. Left committed rather than removed unprompted;
  logged as C11b in [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md).
- `NUXT_CONTACT_WEBHOOK_URL` must be set in the Cloudflare Pages project
  because it is read at runtime by the worker.

**Inferred rationale**: Cloudflare Pages is free, already in the owner's stack,
and is the only free option among those considered that preserves the server
endpoint.

## 29. Deploy via Cloudflare's Git integration, not a GitHub Actions workflow

**Observed.** `.github/workflows/ci.yml` is the only workflow in the repository.
Deployment is configured in the Cloudflare dashboard.

**History**: a `.github/workflows/deploy.yml` using
`cloudflare/wrangler-action` was written on 2026-11-30 and removed the same day,
before ever running. Both approaches were implemented far enough to compare.

**Rationale (owner's decision, stated):** the owner already understood and
preferred Cloudflare's Git integration. Weighed against a GitHub Actions deploy:

| | Git integration (chosen) | Actions + wrangler (rejected) |
| --- | --- | --- |
| Secrets to manage | none | API token + account ID |
| Who builds | Cloudflare | GitHub |
| Branch control | one dashboard setting | four in-repo guards |
| Owner's familiarity | high | none |

The deciding factor was maintainability by the owner, not capability.

**Critical constraint**: the two are mutually exclusive. Running both means two
builds racing on every push to `main`. [AGENTS.md](AGENTS.md) rule 19 forbids
re-adding a deploy workflow for this reason.

**Consequences**:
- Only `main` deploys, enforced by **Settings → Builds & deployments → Branch
  control**: production branch `main`, preview deployments **None**. This is a
  dashboard setting, so it is *not* version-controlled and not visible in the
  repository — a real downside of this choice.
- Cloudflare's free tier allows 500 builds/month; with previews off, only
  `main` consumes them.
- **CI is advisory, not a gate.** Cloudflare does not wait for the GitHub
  Actions tick, so a push straight to `main` deploys even if CI would fail.
  Branch-then-merge is what makes CI protective.

---

## Decisions that are open, not made

Flagged so nobody treats the current state as settled:

| Question | Status |
| --- | --- |
| `profile.yearsExperience` (4) vs the dates (Sept 2021 → 5 years) | Explicitly open in the README; the owner's call. See [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) A1. |
| Whether `go` and `exit` should be discoverable | Not inferable from code (decision 8). |
| ~~Which host serves `rdsarkar.com`~~ | **Resolved 2026-11-30**: Cloudflare Pages — see decision 28. |
| Whether a webhook is configured in production | **Not verified**. |
| Whether to self-host the fonts | Not addressed; recommended in [docs/SECURITY.md](docs/SECURITY.md). |

## Adding to this file

Append a numbered entry when a change is architecturally significant: a new
dependency, a new integration, a change to the content model or the API
contract, a different hosting posture, or the introduction of tests, linting or
CI. Mark it **Observed** or **Inferred**, name the files that evidence it, and
state the consequence — not just the choice. Record the change in
[CHANGELOG.md](CHANGELOG.md) as well.
