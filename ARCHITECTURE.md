# ARCHITECTURE.md

## Shape of the system

A single Nuxt 3 application. One page, one API route, no database, no external
state. SSR renders the full CV as HTML; the terminal experience is layered on
top client-side.

```
                    ┌──────────────────────────────────────────┐
  browser ───────▶  │ Nitro server (node-server preset)        │
                    │  • SSR of pages/index.vue                │
                    │  • POST /api/hire                        │
                    └───────────────┬──────────────────────────┘
                                    │ (only if NUXT_CONTACT_WEBHOOK_URL set)
                                    ▼
                         external webhook (Slack / Discord / Zapier / …)
```

Everything the visitor reads comes from one compile-time module, `data/cv.ts`.
There is no fetching of content at runtime.

## Frontend architecture

- **Rendering**: `ssr: true` (`nuxt.config.ts`). The server emits the page
  shell plus `components/SeoContent.vue`, a visually hidden (`sr-only`) copy of
  the whole CV, so crawlers and screen readers get content even though the
  terminal paints itself with JavaScript.
- **Routing**: file-based, a single route. `pages/index.vue` is the only page;
  `app.vue` wraps `<NuxtPage />` and adds the CRT overlay layers. There is no
  `layouts/` directory and no client-side navigation.
- **Auto-imports**: Nuxt auto-imports `components/*`, `composables/*` and Vue
  APIs. Composables are called without an import (`useViewMode()`,
  `useCommands()`, `useTypewriter()`); Vue APIs are nonetheless imported
  explicitly in most files (see [CONVENTIONS.md](CONVENTIONS.md)).
- **State**: three mechanisms, no store library.
  - `useState<ViewMode>('view-mode', …)` — Nuxt's SSR-safe shared state, the
    only cross-component state.
  - Component-local `ref`s for everything else (`showHire`, `input`,
    `history`, form fields).
  - `localStorage` under `rdsarkar:view-mode` for persistence across visits.
- **Styling**: Tailwind utilities in templates, with a project palette
  (`term.*`, `go.*`, `accent.*`), fonts, shadows and keyframes defined in
  `tailwind.config.js`. Hand-written CSS in `assets/css/main.css` is reserved
  for the CRT overlays, caret, scrollbar, confetti and print rules — things
  utilities cannot express.

## Backend architecture

One Nitro event handler: `server/api/hire.post.ts`.

- Defined with `defineEventHandler` from `h3`; body read with `readBody`.
- Validates and truncates the four fields, throws `createError({ statusCode: 422 })`
  on failure.
- Reads `useRuntimeConfig(event).contactWebhookUrl`. If set, `POST`s a payload
  to it with `$fetch`; otherwise `console.info`s the submission.
- Stateless. Nothing is written to disk or to a database.

See [API.md](API.md) for the contract and [docs/SECURITY.md](docs/SECURITY.md)
for its limitations.

## Directory and file organization

```
app.vue                     root component: CRT overlay layers, title template
nuxt.config.ts              modules, global <head>, runtimeConfig, ssr flag
tailwind.config.js          palette, fonts, keyframes, content globs
tsconfig.json               extends .nuxt/tsconfig.json
netlify.toml                Netlify build config -- now inert, see docs/KNOWN_ISSUES.md C11b
.github/workflows/
  ci.yml                    CI on every branch: typecheck + build, never deploys
                            (deployment is Cloudflare Pages' Git integration,
                             configured in their dashboard, not in this repo)
.env.example                documented env var names, no values
CV_RAJDEEP.pdf              source CV the content was taken from
README.md                   author-facing quick start

assets/css/main.css         Tailwind entry + CRT / caret / confetti / print CSS
components/
  TerminalWindow.vue        window chrome (traffic lights, title bar), slot
  TerminalBoot.vue          plays bootSequence, exposes skip(), emits done
  TerminalShell.vue         prompt, history, Tab completion, dispatch, chips
  TerminalLine.vue          maps one Segment[] to styled spans / anchors
  CommandChips.vue          clickable command buttons, emits run
  ModeToggle.vue            terminal ⇄ GUI button, emits toggle
  GuiCv.vue                 the plain CV; emits hire and terminal
  HireModal.vue             contact form dialog, focus trap, mailto fallback
  ConfettiBurst.vue         110 absolutely positioned animated pieces
  SeoContent.vue            sr-only full CV for crawlers / screen readers
composables/
  useCommands.ts            command registry, resolve(), complete(), chips
  useTypewriter.ts          queued character-by-character printing
  useViewMode.ts            shared + persisted terminal/GUI mode
data/cv.ts                  ALL content: profile, skills, experience, projects,
                            education, references, socials, seo, bootSequence
pages/index.vue             mode switching, SEO meta + JSON-LD, confetti wiring
public/
  favicon.svg  og.png  resume.pdf  robots.txt
server/api/hire.post.ts     the only endpoint
types/terminal.ts           Tone, Segment, TerminalLine, LineSpec,
                            CommandResult, CommandSpec
```

Build artefacts (`.nuxt/`, `.output/`, `dist/`) are gitignored. In this working
copy `dist` is a symlink to `.output/public`; on Netlify the netlify Nitro
preset writes a real `dist` directory (see [DEPLOYMENT.md](DEPLOYMENT.md)).

## Component relationships

```
app.vue
└── pages/index.vue
    ├── ModeToggle              ──toggle──▶ useViewMode().toggle()
    ├── (mode === 'terminal')
    │   ├── TerminalShell       ──gui──▶ set('gui')
    │   │   │                   ──hire──▶ celebrate()
    │   │   └── TerminalWindow
    │   │       ├── TerminalBoot ──done──▶ booted = true
    │   │       │   └── TerminalLine ×n
    │   │       ├── TerminalLine ×n
    │   │       └── CommandChips ──run──▶ TerminalShell.run()
    │   └── SeoContent
    ├── (mode === 'gui')
    │   └── GuiCv               ──hire──▶ celebrate()
    │                           ──terminal──▶ set('terminal')
    ├── ConfettiBurst           (v-if showConfetti, :key forces remount)
    └── HireModal               ──close──▶ showHire = false
```

Communication is props down, events up. No provide/inject. The one exception is
`useViewMode()`, which both `app.vue` and `pages/index.vue` read from shared
`useState`.

`TerminalShell` exposes `run` via `defineExpose`, and `pages/index.vue` holds a
`shell` ref for it — but never calls it. See
[docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md).

## Data flow

### Content → screen

```
data/cv.ts  ──import──▶  composables/useCommands.ts   (builds Segment[] lines)
            ──import──▶  components/GuiCv.vue          (renders directly)
            ──import──▶  components/SeoContent.vue     (renders sr-only)
            ──import──▶  components/TerminalBoot.vue   (bootSequence)
            ──import──▶  pages/index.vue, app.vue      (profile, seo, socials)
```

`data/cv.ts` is a plain TypeScript module with typed exports. Changing content
requires no component edits.

### A command, end to end

1. The visitor submits the input form, presses a chip, or `CommandChips` emits
   `run`. All three land in `TerminalShell.run(raw)`.
2. If the boot sequence is still playing, `run` calls `bootEl.skip()` and
   returns — commands are not accepted before `booted`.
3. `skip()` flushes any in-flight typing, then `echo(cmd)` prints the prompt
   line instantly.
4. The command is pushed onto `history` (deduplicated against the previous
   entry) and `historyIndex` resets to `-1`.
5. `resolve(cmd)` in `useCommands.ts` normalises the input, checks the `sudo` /
   `hire` patterns first, then looks up the registry by name or alias, and
   returns a `CommandResult` — `{ lines, effect? }`. Command functions are pure:
   they only read `data/cv.ts` and return data.
6. `effect === 'clear'` clears the buffer and returns. Otherwise the lines plus
   a trailing blank are handed to `print()`.
7. `useTypewriter` appends them to its queue; `pump()` reveals the head line
   `charsPerTick` characters per `tickMs`, pausing `gapMs` (or `lineGapMs`)
   between lines, then recurses. Under `prefers-reduced-motion` every line is
   revealed instantly and gaps are zero.
8. `visibleLines` (completed lines + the partially revealed head) renders
   through `TerminalLine`, which maps each `Segment.tone` to a Tailwind class
   and emits an `<a target="_blank" rel="noopener noreferrer">` when `href` is
   present.
9. `effect === 'gui'` emits `gui`; `effect === 'hire'` emits `hire`, which
   `pages/index.vue` turns into confetti plus the modal.

### A contact submission

```
HireModal (client validation) ──$fetch POST /api/hire──▶ hire.post.ts
                                                          ├─ 422 on invalid
                                                          ├─ webhook set? POST on
                                                          └─ else console.info
            ◀── { ok: true, status: 201 } ──┘
on failure: state = 'error' and a mailto: link is offered
```

## Application lifecycle

1. **Server**: Nitro renders `pages/index.vue`. `useViewMode()` initialises
   `mode` to `'terminal'` (it cannot read `localStorage` server-side), so the
   server HTML is always the terminal shell plus `SeoContent`. `useHead` injects
   meta, canonical link and the JSON-LD script.
2. **Hydration**: Vue takes over. `useViewMode`'s `onMounted` reads
   `rdsarkar:view-mode` and, if it says `gui`, switches mode — a visitor who
   chose GUI mode sees the terminal for one frame first.
3. **Boot**: `TerminalBoot.onMounted` queues all of `bootSequence`. A `watch` on
   `isTyping` emits `done` on the `true → false` edge.
4. **Interactive**: `booted` becomes `true`, the prompt renders, and the input
   is focused — only on viewports ≥ 640px, so mobile keyboards do not pop up
   (`focusInput()` in `TerminalShell.vue`).
5. **Teardown**: `useTypewriter` clears its timer in `onBeforeUnmount`;
   `HireModal` removes its `keydown` listener in `onBeforeUnmount`.

## Third-party integrations

Only two, both optional or cosmetic: Google Fonts (stylesheet link in
`nuxt.config.ts`) and a user-supplied contact webhook. Full detail in
[docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).

## Architectural patterns in use

- **Single source of truth for content.** `data/cv.ts` is the only place text
  lives; three different renderers consume it.
- **Data, not markup, as the command output format.** Commands return
  `Segment[]` arrays. Nothing builds HTML strings, so there is no `v-html` and
  no injection surface in the terminal.
- **Registry + dispatcher.** `registry: CommandSpec[]` plus `resolve()` makes
  adding a command a one-object change.
- **Effects as declarative tags.** A command cannot touch the DOM or switch
  modes; it returns `effect: 'clear' | 'gui' | 'hire' | 'noop'` and the shell
  decides. Keeps command functions pure and testable.
- **Composables as the unit of reuse.** Animation, mode and command logic each
  live in one composable with a small returned surface.
- **Progressive enhancement.** Chips for non-typists, GUI mode for
  non-terminal-users, `mailto:` when the endpoint fails, PDF for everyone,
  `sr-only` CV for crawlers, reduced-motion path for everyone else.
- **Presentational components stay dumb.** `TerminalLine`, `TerminalWindow`,
  `CommandChips`, `ModeToggle` and `ConfettiBurst` hold no business logic.
