# docs/KNOWN_ISSUES.md

Findings from a full read of the source on **2026-11-30**. Nothing in this file
has been fixed — this is a documentation-only inventory. Each entry names the
file and line so it can be confirmed before anyone acts on it.

Severity: **A** = user-visible or data-losing · **B** = correctness / stale
content · **C** = technical debt, cosmetic, or latent.

---

## ~~A1~~ — RESOLVED 2026-11-30 — owner confirmed the figure is 4

**Owner's decision: `yearsExperience` stays `4`.** The figure is deliberate and
no longer treated as a defect. `profile.summary` and `seo.description` already
spell out "four years", so all six places agree.

One thing to be aware of rather than fix: `experience[0].period` reads
"September 2021 — Present", so a reader doing the arithmetic lands on a larger
number. That is a presentation choice for the owner, not an inconsistency in
the code.

The related half of this finding, B1, **is** fixed — see below.

### Original finding

`data/cv.ts:44` — `yearsExperience: 4`, while `experience[0].period` is
`'September 2021 — Present'`. As of November 2026 that is **five years**, not
four.

It is not a one-line fix, because the number is used in five places and the text
around it has been written to match:

| Where | Renders |
| --- | --- |
| `pages/index.vue:85` | `Golang Engineer · 4 years · …` |
| `components/GuiCv.vue:20` | `GOLANG ENGINEER · 4 YEARS` |
| `composables/useCommands.ts:30` | `4 years experience · Dhaka` |
| `composables/useCommands.ts:204, 208` | `role · Golang Engineer (4y)`, `uptime · 1460 days of backend` |
| `data/cv.ts:50` and `seo.description` | the words **"four years"**, written out in prose |
| `composables/useCommands.ts` | ~~the `experience` command's description~~ — now derived, see B1 |

Bumping the number alone leaves "four years" in the summary and the SEO
description contradicting it. All five need to move together. The existing
[README.md](../README.md) already flags this as an open decision for the owner —
it is the author's call how to count, so **ask before changing it**.

## ~~A2~~ — FIXED 2026-11-30 — a failing webhook no longer loses the submission

**Resolved.** The outbound `$fetch` is now wrapped in `try/catch`. On failure
the submission is written to the log via
`console.error('[hire] webhook delivery failed, submission kept in the log', …)`
and the client still receives 200. Verified against a running build pointed at
an unreachable webhook: HTTP 200, full payload in the log.

The original finding is kept below for context.

### Original finding

`server/api/hire.post.ts:35-45`. The outbound `await $fetch(webhook, …)` has no
`try/catch`. If the webhook is down, rate-limited, or rejects the payload shape:

- the rejection propagates, Nitro returns **500**;
- the visitor sees the error state;
- the message is **gone** — the `console.info` fallback is in the `else`
  branch, so nothing is logged.

A recruiter's enquiry is the single most valuable thing this site handles, so
this is the highest-value fix in the file. Wrapping the forward and logging on
failure makes the endpoint lossless while still returning `{ ok: true }`.

Related: Discord webhooks expect `content`, not `text`, so pointing
`NUXT_CONTACT_WEBHOOK_URL` at Discord will likely 400 and hit exactly this path
— see [INTEGRATIONS.md](INTEGRATIONS.md).

## ~~A3~~ — PARTLY FIXED 2026-11-30 — rate limiting added

**Resolved for the naive case.** `POST /api/hire` now allows **3 submissions
per IP per 60 seconds**, counted before the body is read, returning 429 with a
`retry-after: 60` header. Verified against a running build: attempts 1–3
returned 200, attempts 4–5 returned 429.

**Still open:** the limiter is an in-memory `Map`, so on Cloudflare Workers each
isolate holds its own copy and loses it on cold start. It does not stop a
distributed flood. The durable fix is a **Cloudflare WAF rate limiting rule** on
`/api/hire` (free tier includes one), which runs at the edge before the Worker
is invoked. There is still no CAPTCHA, honeypot or origin check. See
[SECURITY.md](SECURITY.md) limitation 1.

## A4 — One frame of the wrong view for returning GUI visitors

`composables/useViewMode.ts:16-31`. `localStorage` cannot be read during SSR, so
the server always renders terminal mode. A visitor who previously chose GUI mode
gets terminal HTML, then a switch on `onMounted` — a visible flash.

Unavoidable with pure `localStorage` and SSR. The usual fixes are a cookie
(readable server-side, via `useCookie`) or accepting the flash. Not a bug so
much as a consequence of the chosen trade-off; recorded in
[../DECISIONS.md](../DECISIONS.md).

---

## ~~B1~~ — FIXED 2026-11-30 — the description is now derived from the data

**Resolved.** The hard-coded `'4 years, 3 roles'` is gone. The description is
now computed:

```ts
description: `${profile.yearsExperience} years, ${experience.length} ${experience.length === 1 ? 'role' : 'roles'}`
```

It renders as **"4 years, 1 role"** and pluralises itself, so it can never drift
from `data/cv.ts` again. Add a second job and it updates on its own.

### Original finding

`composables/useCommands.ts:261`:
```ts
{ name: 'experience', description: '4 years, 3 roles', … }
```
`data/cv.ts:100-116` contains exactly **one** `Job`. The string is printed
verbatim by `help`, so the site tells visitors there are three roles and then
shows one. `experienceCmd()` itself is correct — it derives
`// ${experience.length} roles, most recent first` from the data.

The description should be derived, or at minimum corrected. Combine with A1.

## B2 — `help`'s "also:" line is hand-written and already incomplete

`composables/useCommands.ts:296`:
```ts
[dim('also: '), { t: 'ls, neofetch, gui' }, …]
```
There are **five** hidden commands: `ls`, `neofetch`, `gui`, `go`, `exit`.
`go` and `exit` are undiscoverable — absent from `help`, from the chips, and
from Tab completion (which filters hidden commands). The line is a literal, so
it will not update when a hidden command is added.

Either derive it from `registry.filter((c) => c.hidden)` minus whatever should
stay secret, or accept that `go` and `exit` are deliberately hidden. Both are
defensible; the current state is just inconsistent with itself.

## B3 — The `body` font-family declaration is invalid and never applies

`assets/css/main.css:19`:
```css
font-family: '"JetBrains Mono"', ui-monospace, monospace;
```
The first entry is a CSS *string* whose contents include literal quote
characters, so it is not a valid family name and is discarded. The effective
body font is `ui-monospace`, **not JetBrains Mono**.

It should be `'JetBrains Mono', ui-monospace, monospace`. The equivalent entry
in `tailwind.config.js:38` (`'"JetBrains Mono"'`) is correct, because Tailwind
emits the inner quotes into the CSS value — so anything carrying `font-mono`
does get the right font. Only inherited body text is affected, which is why this
has gone unnoticed.

## B4 — Hard-coded skills in the page header

`pages/index.vue:86-87` writes `REST APIs` and `PostgreSQL` directly into the
template, violating the project's own single-source-of-truth rule (`data/cv.ts`
is supposed to be the only place content lives — see
[../CONVENTIONS.md](../CONVENTIONS.md)). Editing `skills` will not update the
header.

## B5 — `lsCmd` output is self-contradictory

`composables/useCommands.ts:185-198` lists six entries and then says
`total 6 · 1 placeholder résumé, 0 regrets`. The count is right, but
`resume.pdf` is listed as a fake file while a **real** `/resume.pdf` is served
from `public/` and linked from `socials`. Calling it a placeholder undersells
the actual download. Cosmetic, but it is the kind of inconsistency a careful
reader notices.

## B6 — `robots.txt` has no `Sitemap:` directive, and no sitemap exists

`public/robots.txt` is two lines. There is no `sitemap.xml` and no
`nitro.prerender`/sitemap module. For a single-page site the SEO cost is close
to zero, so this is a deliberate-looking omission rather than a defect — noted
because `robots.txt` is the first file an SEO review opens.

---

## C1 — Dead code: the `shell` ref is never used

`pages/index.vue:10` declares
`const shell = ref<{ run: (cmd: string) => void } | null>(null)` and
`pages/index.vue:91` binds `ref="shell"` to `TerminalShell`, which exposes `run`
via `defineExpose`. **Nothing ever calls `shell.value.run(...)`.**

Either an unfinished feature (deep-linking a command, e.g. `?cmd=skills`) or a
leftover. `defineExpose({ run })` in `TerminalShell.vue:147` exists only to
serve this ref. Harmless, but it misleads a reader into thinking there is an
external entry point.

## C2 — `onGui()` is an unused indirection

`pages/index.vue:21-23` defines `function onGui() { set('gui') }` and wires it
to the shell's `gui` event, while the two other call sites use `set('gui')`
inline. Three paths to the same thing, one of them a named wrapper. Trivial, but
it is the only inconsistency of its kind in the file.

## C3 — `@keyframes flicker` is defined twice, with different values

- `tailwind.config.js:52-56` → `0%,100%: 0.035`, `48%: 0.045`, `52%: 0.02`
- `assets/css/main.css:66-77` → `0%,100%: 0.03`, `48%: 0.045`, `52%: 0.018`

`.crt-flicker` uses plain `animation: flicker 6s infinite`, so which definition
wins depends on stylesheet order. The visual difference is imperceptible
(opacities around 0.02–0.045), but two sources of truth for one animation is a
trap. The Tailwind `animate-flicker` utility is never used in any template, and
neither is `animate-blink` — the caret has its own `caretBlink` keyframes in
`main.css`. Only `animate-fade-up` is actually used (`HireModal.vue:85`).

## C4 — The reduced-motion check does not react to changes

`composables/useTypewriter.ts:58-60` reads
`window.matchMedia('(prefers-reduced-motion: reduce)').matches` **once at
setup** into a plain `let`. No `addEventListener('change', …)`. A visitor who
changes the OS setting mid-session keeps the old behaviour until reload. The CSS
half of the feature (`assets/css/main.css:79-91`) does react, so the two halves
can disagree.

## C5 — Modal focus trap can include a disabled button

`components/HireModal.vue:52-54` collects
`querySelectorAll('button, input, textarea, a[href]')` without filtering out
`[disabled]`. The submit button is disabled until the form is valid, so while
the form is empty the computed `last` element is unfocusable. Browsers skip
disabled elements natively, so the wrap-around comparison
(`document.activeElement === last`) never matches and Tab can escape the dialog
until the form becomes valid. Minor, but it is an accessibility feature that
does not fully hold.

## C6 — No `aria-live` region on terminal output

`TerminalShell.vue` renders new lines into a plain `<div>`. A screen-reader user
who runs a command is not told that anything happened.
`components/SeoContent.vue` means the *content* is reachable, so nothing is
unavailable — but the interactive experience is effectively sighted-only. A
`aria-live="polite"` region (or routing output through one) would close the gap.

## C7 — `TerminalBoot` never emits `done` if `bootSequence` is empty

`components/TerminalBoot.vue:35-37` detects completion by watching `isTyping`
for a `true → false` edge. With an empty `bootSequence`, `isTyping` never goes
true, `done` never fires, and `booted` stays `false` — the prompt never appears
and the site is permanently stuck at "booting…". Latent: the array currently has
14 entries. Worth knowing before anyone makes the boot configurable or
skippable-by-default.

## C8 — Unused and redundant type members

`types/terminal.ts`:
- `Tone` includes `'cmd'`, which `TerminalLine.vue:8` maps to the same class as
  `'default'`. It is used only in `bootSequence` entries, where
  `TerminalBoot.toLine()` intercepts it and builds its own segments — so the
  tone never reaches `TerminalLine`.
- `CommandResult.effect` includes `'noop'`. `resolve()` returns it for empty
  input (`useCommands.ts:306`), but `TerminalShell.run()` returns early on an
  empty command, so that branch is unreachable and `'noop'` is never handled.

## C9 — `v-for` key collisions are possible and unguarded

- `components/SeoContent.vue:30` keys experience on `job.company` alone — two
  roles at the same company would collide.
- `components/GuiCv.vue:76` keys on `job.company + job.period`, which is safer
  but still not guaranteed.
- Projects key on `p.name`, education on `e.school`, socials on `s.key`.

Nothing validates uniqueness. With one job and six distinct projects this is
theoretical today; it becomes real the moment a second role at the same employer
is added. See [../DATABASE.md](../DATABASE.md).

## ~~C10~~ — FIXED 2026-11-30 — the duplicate résumé PDF is gone

`CV_RAJDEEP.pdf` at the repo root was **byte-identical** to `public/resume.pdf`
(confirmed with `cmp`), so 120 KB was stored twice with no process keeping the
two in step. The root copy was referenced by nothing in code and has been
deleted; `public/resume.pdf` is the single source.

**Still open:** nothing type-checks that `public/resume.pdf` exists. The
`/resume.pdf` string in `data/cv.ts` is just a string, so removing the file
would produce a silent 404 behind the Résumé link.

## ~~C11~~ / ~~C11b~~ — RESOLVED 2026-11-30 — `netlify.toml` deleted

Both findings concerned a committed `netlify.toml` that had become inert once
the site moved to Cloudflare. The file has been removed, so neither the
confusing `publish = "dist"` nor the misleading leftover config exists any
more. Deployment is Cloudflare's Git integration; see [CI_CD.md](CI_CD.md).

The original findings follow for context.

### Original finding — C11

`nuxt.config.ts` sets no `nitro.preset`. Locally, `nuxt build` uses
`node-server` and writes `.output/` — **no `dist/` is produced**. The setting
works only because Nitro auto-detects the `NETLIFY` env var and switches to its
`netlify` preset, which does write `dist/`.

Compounding the confusion: in this working copy `dist` is a **symlink** to
`.output/public`, created outside the build and containing no `index.html`. A
reader checking whether `publish = "dist"` is right will find a directory that
looks wrong. Pinning `nitro: { preset: 'netlify' }` or a comment in
`netlify.toml` would remove the ambiguity. See
[../DEPLOYMENT.md](../DEPLOYMENT.md).

### Original finding — C11b

As of 2026-11-30 the site deploys to **Cloudflare** via Cloudflare's Git
integration, not Netlify. `netlify.toml` was still in the repository declaring
`publish = "dist"` and `NODE_VERSION = "20"`.

It was harmless — only Netlify reads it — but actively misleading to anyone
orienting themselves from the config files, and it was the reason C11 above was
confusing in the first place.

Note the coincidence that kept this from being noticed: the Cloudflare preset
*also* outputs to `dist/`, so `publish = "dist"` happens to be correct for both.

## C11c — The deploy configuration is not version-controlled

Deployment is Cloudflare Pages' Git integration, so the build command, the
output directory, `NODE_VERSION`, the production branch and — critically — the
**preview deployments: None** setting all live in the Cloudflare dashboard, not
in this repository.

Consequences:
- Nothing in git records how production is built. A fresh clone gives no clue.
- The branch policy ("only `main` deploys") cannot be reviewed in a diff, and
  an accidental dashboard change is silent.
- CI is **advisory, not a gate** — Cloudflare does not wait for the GitHub
  Actions tick, so a push straight to `main` deploys even if CI would fail.

Accepted deliberately ([../DECISIONS.md](../DECISIONS.md) decision 29) in
exchange for an owner-maintainable setup with no API tokens. Mitigation: the
exact settings are written down in [CI_CD.md](CI_CD.md) Part 3, so they can be
re-created or audited by hand.

## C12 — Tailwind content glob points at a directory that does not exist

`tailwind.config.js:7` includes `'./layouts/**/*.vue'`. There is no `layouts/`
directory. Harmless, but it implies a structure the project does not have.

## C13 — `target="_blank"` on `mailto:` and `tel:` links

`components/GuiCv.vue:33-43` applies `target="_blank" rel="noopener noreferrer"`
to every `socials` link uniformly, including `mailto:` and `tel:`. Behaviour
varies by browser (usually a flashed blank tab). Cosmetic.

## C14 — `ConfettiBurst`'s comment contradicts its implementation

`components/ConfettiBurst.vue:8` says "Deterministic-ish random spread,
generated once per mount" above a `computed` that calls `Math.random()`. It is
not deterministic in any sense. The *once per mount* part is accurate (a
`computed` with no reactive dependencies evaluates once). No hydration mismatch
risk, because the component only mounts on a client-side trigger.

## C15 — Confetti can be cut off mid-flight

`pages/index.vue:16-18` hides the confetti after **5200 ms**. Worst-case piece
lifetime is `delay (≤1.1s) + duration (≤4.2s) = 5.3s`
(`ConfettiBurst.vue:18-19`). A few of the slowest pieces vanish mid-screen.
Barely perceptible among 110 pieces, but the two numbers should be derived from
one another rather than guessed.

## C16 — `TerminalWindow` props are never overridden

`components/TerminalWindow.vue` accepts `title` and `subtitle` with defaults
(`'rajdeep@cv: ~/go/src/rajdeep'`, `':8080'`). The single call site
(`TerminalShell.vue:151`) passes neither. Harmless API surface for a one-use
component.

---

## Incomplete functionality

| Thing | State |
| --- | --- |
| Deep-linking a command (the likely purpose of C1) | not implemented; the plumbing (`defineExpose` + the `shell` ref) is in place and unused |
| `project.url` / `project.repo` | both optional and **unset on all six projects**, so the "view source →" link in `GuiCv.vue:132-140` and the URL line in `projectsCmd()` never render today |
| `Job.location` in the terminal | rendered, but with one job the "most recent first" ordering logic is untested |
| Test suite | none — see [../TESTING.md](../TESTING.md) |
| Linting / formatting | no ESLint, no Prettier, no config, no script |
| CI | **resolved 2026-11-30** — `.github/workflows/ci.yml` runs typecheck + build on all branches. Deployment is Cloudflare Pages' Git integration. See [CI_CD.md](CI_CD.md). Dependency scanning is still absent. |

## Technical debt

1. **No automated verification beyond `vue-tsc` and a build.** CI now runs both
   on every branch ([CI_CD.md](CI_CD.md)), but there are still no tests for it
   to run, so the gap below is unchanged — only its enforcement improved. Every
   behaviour that matters
   — boot completion, the typewriter queue, history, Tab completion, the focus
   trap, the modal state machine, server validation boundaries — is untested and
   verifiable only by hand. The pure functions (`resolve`, `complete`,
   `sliceSegments`, the validation block in `hire.post.ts`) are already shaped
   for unit testing; nothing is stopping it.
2. **No linter**, so style consistency (currently very good) rests entirely on
   discipline. A future agent has no automated signal, and CI cannot gate on it.
3. **Caret ranges in `package.json`** mean a fresh `npm install` can pull a
   different minor Nuxt. *Partly resolved*: CI uses `npm ci`, which installs
   exactly what `package-lock.json` pins. **Not resolved for production** —
   Cloudflare's builder runs its own install step, so verify it uses `npm ci`
   (it does when a lockfile is present, but this was **not verified** on your
   account). Local `npm install` can still drift.
4. **Hand-maintained parallel arrays**: `chips` (7 names) must be kept in step
   with `registry` (12 commands) by hand, and `help`'s "also:" line with the
   hidden set (B2). Three sources of truth for one command list.
5. **Duplicated validation**, client and server (`HireModal.vue:29-34` vs
   `hire.post.ts:28`). The rules match today. A shared schema in `types/` would
   stop them drifting.
6. **Two keyframe definitions for `flicker`** (C3), plus unused Tailwind
   animation utilities.
7. **No error boundary or `error.vue`.** An unhandled client error leaves the
   default Nuxt error page; a 404 on any path other than `/` is unstyled and
   does not match the terminal aesthetic.
8. **One component carries real complexity.** `TerminalShell.vue` holds input
   handling, history, completion, dispatch, focus, scroll and click behaviour.
   It is readable at its current size, but it is the file that will become
   unwieldy first. Extracting a `useShellHistory` composable is the obvious
   next split.

## Architectural limitations

These are consequences of deliberate choices, not mistakes. Recorded so nobody
"fixes" them by accident — see [../DECISIONS.md](../DECISIONS.md).

- **Content changes require a rebuild and redeploy.** `data/cv.ts` is compiled
  into the bundle. There is no CMS and no runtime content fetch.
- **Submissions are not durable.** Nothing queues, retries or stores them. With
  no webhook configured they exist only in the server log.
- **The contact endpoint vanishes on a static deploy** (`npm run generate`).
  The form degrades to `mailto:`, which is designed for, but it means the
  hosting choice silently changes a feature.
- **Terminal mode is sighted-and-JS-only** as an *experience*. The content is
  always reachable via `SeoContent.vue` and the PDF, but the interaction is not.
- **The caret depends on a monospace font** (`left: ${input.length}ch`). Any
  change to the mono stack misaligns it.
- **One route, one page.** Adding a second page means introducing layouts and
  deciding how mode switching interacts with navigation — neither exists yet.

## Areas requiring future investigation

| Question | Why it is open |
| --- | --- |
| ~~Where is `rdsarkar.com` actually hosted?~~ | **Resolved 2026-11-30**: Cloudflare Pages (free), domain at Hostinger. Confirmed by the owner; CD implemented in [CI_CD.md](CI_CD.md). |
| Is `NUXT_CONTACT_WEBHOOK_URL` set in production? | Cannot be determined from the repository. On Cloudflare it belongs in **Pages → Settings → Variables and Secrets**, not in GitHub secrets, because it is read at runtime ([CI_CD.md](CI_CD.md) step 7). If unset, live submissions reach only the Worker log. **Not verified.** |
| Has the form ever been exercised in production? | No analytics, no persistence, no logs available here. **Not verified.** |
| ~~Is `public/resume.pdf` identical to `CV_RAJDEEP.pdf`?~~ | **Resolved 2026-11-30**: they were byte-identical (`cmp`), and the duplicate was deleted. Whether `public/resume.pdf` is the *current* CV is still for the owner to confirm. |
| Does `og.png` render correctly in link previews? | Requires an external debugger. **Not verified.** |
| Real-browser behaviour of the typewriter, focus and print paths | Not exercised in this review — only `npm run typecheck` was run (clean). See the manual checklist in [../TESTING.md](../TESTING.md). |
| Lighthouse / Core Web Vitals | Never measured. The Google Fonts render-blocking stylesheet is the obvious first suspect. **Not verified.** |
| Whether `go` and `exit` are meant to be discoverable | Design intent, not inferable from code. Ask the owner. |

## Suggested priority

1. ~~A2 — wrap the webhook call~~ **done 2026-11-30**
2. ~~A3 — rate-limit `/api/hire`~~ **done 2026-11-30** (in-memory; add a
   Cloudflare WAF rule for durable protection)
3. ~~A1 + B1 — resolve the years/roles inconsistency~~ **done 2026-11-30**
   (owner confirmed 4; the roles count is now derived)
4. B3 — fix the `body` font-family
5. C1 — either finish deep-linking or delete the dead ref
6. B2, B4 — derive the hand-written strings from data
7. Add unit tests for the pure functions (`resolve`, `complete`, validation,
   and now the rate limiter)
8. The rest, opportunistically
