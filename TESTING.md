# TESTING.md

## Current state: there is no test suite

Verified by inspection:

- No `test` or `lint` script in `package.json`.
- No test runner in `devDependencies` — the five entries are
  `@nuxtjs/tailwindcss`, `nuxt`, `tailwindcss`, `typescript`, `vue-tsc`.
- No `*.test.ts`, `*.spec.ts`, `__tests__/`, `tests/`, `e2e/` or `cypress/`
  anywhere in the tracked tree.
- No `vitest.config.*`, `playwright.config.*`, `jest.config.*`.
- No test runner in CI. (CI itself **does** exist as of 2026-11-30 —
  `.github/workflows/ci.yml` runs `typecheck` and `build` on every branch —
  but there are no tests for it to run. See [docs/CI_CD.md](docs/CI_CD.md).)
- No ESLint or Prettier configuration.

Test coverage is therefore **0%**. Do not write documentation implying
otherwise, and do not claim to have run tests.

The `projects` entry named "API Testing with Postman" and the `Postman` skill
in `data/cv.ts` describe work done on a different system; there is no Postman
collection in this repository.

## What verification does exist

### Type checking — the only automated check

```bash
npm run typecheck    # → nuxt typecheck → vue-tsc
```

Status as of 2026-11-30: **passes with no errors**. This covers props, emits,
the `Segment` / `CommandResult` contracts, and the `data/cv.ts` interfaces. It
does not cover runtime behaviour, timing, focus, or CSS.

### Both checks run automatically in CI

`.github/workflows/ci.yml` runs `npm ci`, `npm run typecheck` and
`npm run build` on **every branch** and every pull request, then asserts the
build output exists.

Deployment is separate: Cloudflare Pages' Git integration builds `main` itself.
Note the consequence — **CI is advisory, not a gate.** Cloudflare does not wait
for the green tick, so a push straight to `main` deploys even if CI would fail.
Working on a branch and merging after the tick is what makes CI protective.

CI catches type errors, syntax errors, broken imports and build failures. It
cannot catch a broken Tab completion, a modal that will not close, or a
mis-timed animation — **the manual checklist below is still the real safety
net.** Setup and line-by-line explanation: [docs/CI_CD.md](docs/CI_CD.md).

### Build check

```bash
npm run build        # nitro build into .output/
npm run preview      # serve it
```

A successful build is the de facto gate before deploy.

### Editor diagnostics

`tsconfig.json` extends `.nuxt/tsconfig.json`, which `npm run postinstall`
(`nuxt prepare`) generates. If types look broken after a fresh clone, run
`npm install` or `npx nuxt prepare` first.

## Manual test checklist

Until an automated suite exists, these are the paths that types cannot protect.
Run them with `npm run dev` on <http://localhost:3000>.

**Boot sequence**
- [ ] All 14 `bootSequence` lines play in order, then the welcome lines appear.
- [ ] Clicking anywhere in the shell during boot skips to the end immediately.
- [ ] Typing a command during boot skips the boot instead of running it.
- [ ] The prompt appears and, on a ≥640px viewport, is focused.

**Shell**
- [ ] Each public command renders: `whoami`, `skills`, `experience`,
      `projects`, `contact`, `help`, `clear`.
- [ ] Each hidden command renders: `ls`, `neofetch`, `go`, `gui`, `exit`.
- [ ] Aliases resolve: `exp`, `work`, `proj`, `email`, `?`, `man`, `cls`.
- [ ] Unknown input prints `rajsh: command not found: …` plus the `help` hint.
- [ ] Mixed case and extra spaces resolve (`  SKILLS  ` works).
- [ ] `↑` / `↓` walk history; `↓` past the newest clears the input.
- [ ] A repeated command is not duplicated in history.
- [ ] `Tab` completes a unique prefix (`sk` → `skills`); an ambiguous or hidden
      prefix does nothing (`g` does not complete to `gui`).
- [ ] `Ctrl+L` clears; `Ctrl+C` stops the typing and clears the input.
- [ ] Clicking a link inside output does not steal focus or skip typing.
- [ ] Submitting an empty line echoes a bare prompt.
- [ ] The view auto-scrolls to the newest line.

**Easter egg**
- [ ] `sudo hire rajdeep` → auth theatre, confetti, modal opens.
- [ ] `hire` and `hire me` do the same.
- [ ] Any other `sudo …` prints the denial plus the hint.
- [ ] The GUI-mode `sudo hire rajdeep` button does the same.
- [ ] Confetti clears after ~5.2s; firing twice remounts it (`:key`).

**Mode switching**
- [ ] The toggle swaps terminal ⇄ GUI and the label updates.
- [ ] The choice survives a reload (`rdsarkar:view-mode` in `localStorage`).
- [ ] `gui` as a command switches too.
- [ ] "read the plain CV instead" and "back to terminal" both work.
- [ ] Scanlines and flicker are present in terminal mode, absent in GUI mode.
- [ ] In a private window with storage blocked, the page still loads.

**Contact form**
- [ ] Submit is disabled until name, a valid email and a message are present.
- [ ] A valid submission reaches the server (check the console for
      `[hire] submission received`, or your webhook).
- [ ] Success shows `201 Created` and the thank-you state.
- [ ] A failed request shows the error plus a working "email instead" link.
- [ ] `Escape` closes; the backdrop click closes; `Tab` cycles within the
      dialog and does not escape it.
- [ ] The name field is focused on open.
- [ ] Server-side rejection: `curl` the endpoint with `{"name":"x"}` → 422.

**Accessibility, SEO, print**
- [ ] With `prefers-reduced-motion: reduce`, lines appear instantly, the
      flicker stops and confetti does not animate.
- [ ] `view-source` on `/` contains the full CV text (from `SeoContent.vue`).
- [ ] `view-source` contains the canonical link, OG/Twitter tags and the
      `application/ld+json` `Person` block.
- [ ] Printing in GUI mode hides the toggle and CTA and prints dark-on-white.
- [ ] A keyboard-only pass reaches every chip, the toggle and all form fields
      with a visible focus ring.

**Responsive**
- [ ] At <640px the input is not auto-focused (no keyboard pop-up) and chips
      wrap.
- [ ] No horizontal scroll at 320px.

## If you add tests

No framework is chosen, so this is guidance, not existing practice.

- **Unit-test the pure logic first** — it is the easiest and highest value:
  - `composables/useCommands.ts` → `resolve()` (alias lookup, the `sudo`
    patterns, unknown-command output, `effect` values) and `complete()`.
    These functions have no DOM dependency.
  - `composables/useTypewriter.ts` → the `sliceSegments` reveal, queue order,
    `skip()` and `clear()`. Needs fake timers.
  - `server/api/hire.post.ts` → the validation boundaries (1 vs 2 character
    name, bad emails, 4 vs 5 character message, truncation at the limits) and
    the webhook-vs-log branch.
- **Component tests** for `TerminalLine.vue` (tone → class mapping, anchor
  rendering with `rel="noopener noreferrer"`) and `HireModal.vue` (the state
  machine, the focus trap).
- **E2E** for the full journey in [docs/USER_FLOWS.md](docs/USER_FLOWS.md):
  boot → skip → `help` → `sudo hire rajdeep` → submit. Mock `/api/hire`.
- Put unit tests next to the source or under `tests/` mirroring the tree; pick
  one and be consistent.
- Add the runner to `devDependencies` and a `test` script to `package.json`,
  then **update this file** and [AGENTS.md](AGENTS.md) rule 16 so future agents
  know a suite exists and how to run it. Also add a `npm test` step to
  `.github/workflows/ci.yml` so it actually gates merges.
- Prefer `@nuxt/test-utils` + Vitest, which matches the stack, over bringing in
  an unrelated runner.

## Conventions to follow in tests

- Keep the pure functions pure so they stay testable without a DOM. Commands
  must not reach for `window` or mutate state — that is what the `effect` tag
  in `CommandResult` is for.
- Do not generate fake CV data into `data/cv.ts`. Build fixtures in the test
  file.
- Timing-dependent tests must use fake timers; the typewriter is `setTimeout`
  driven, not `requestAnimationFrame` driven.
