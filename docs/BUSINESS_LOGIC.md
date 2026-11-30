# docs/BUSINESS_LOGIC.md

The "business" here is persuasion: get a recruiter from landing to contact with
as little friction as possible. Every rule below exists in code; file and line
references are given so each can be checked.

## Core rules

1. **Content has exactly one home.** All text comes from `data/cv.ts`. No
   component contains CV copy. Changing the CV never requires touching a
   component. (`data/cv.ts` header comment; three independent renderers consume
   it.)
2. **Every interactive path has a non-interactive equivalent.** Typing →
   command chips. Terminal → GUI mode. Form → `mailto:`. Screen → PDF. JS →
   `sr-only` server-rendered CV. This is the central product rule; preserve it.
3. **Nothing is required of the visitor.** No login, no consent gate, no
   cookie banner, no paywall. The only input the app accepts is the optional
   contact form.
4. **Motion is optional.** `prefers-reduced-motion: reduce` is honoured in both
   CSS and JavaScript, not just CSS.
5. **Theatre never lies about state.** The boot sequence, `jwt=on`, the
   PostgreSQL line and the `sudo` password prompt are presentation. No
   credential is checked and no connection is opened. See
   [SECURITY.md](SECURITY.md).

## Workflow: boot sequence

`components/TerminalBoot.vue` + `bootSequence` in `data/cv.ts`.

- On mount, all 14 lines are queued at once: `print(bootSequence.map(toLine))`.
- `toLine()` maps each entry's `tone` to a prefix and styling:
  `cmd` → `$ ` + bold (and strips a leading `$ ` from the text so it is not
  doubled); `accent` → `▶ ` + cyan; `ok` → green; anything else → dim, except
  `warn` → yellow.
- Each entry's `delay` becomes that line's `gapMs`, so the pacing is authored
  per line in the data, from 110 ms to 300 ms.
- Completion is detected by watching `isTyping` for the `true → false`
  transition, then emitting `done`:
  ```ts
  watch(isTyping, (now, before) => { if (before && !now) emit('done') })
  ```
  Consequence: if `bootSequence` were ever empty, `isTyping` would never go
  true and `done` would never fire, leaving the shell permanently un-booted.
- `skip` is exposed via `defineExpose` so the parent can fast-forward.

**Rule: commands are not accepted until boot completes.** Both the input and a
click act as "skip the boot" instead (`TerminalShell.vue:69-76` and `136-145`).

After `done`, `onBootDone()` sets `booted = true` and prints the welcome lines,
and a `watch(booted)` scrolls to the bottom and focuses the input.

## Workflow: running a command

`components/TerminalShell.vue` → `composables/useCommands.ts`.

Three entry points converge on `run(raw)`: submitting the form, a
`CommandChips` `run` event, and the exposed `run` method.

Order of operations in `run()`:

1. Not booted → `bootEl.skip()` and return.
2. Empty input → `echo('')` (a bare prompt line) and return. Nothing else
   happens; this mirrors a real shell.
3. `skip()` — any in-flight typing is flushed instantly, so a visitor can
   fire commands back to back without waiting.
4. `echo(cmd)` prints `rajdeep@cv:~$ <cmd>` with `instant: true` — the echo
   never animates.
5. **History dedup rule**: push only if different from the previous entry
   (`if (history[history.length - 1] !== cmd)`). Repeating a command does not
   fill the history. `historyIndex` resets to `-1`.
6. `resolve(cmd)` returns a `CommandResult`.
7. `effect === 'clear'` short-circuits: clear the buffer and return *without*
   printing the result lines.
8. Otherwise print `[...result.lines, '']` — **every command's output is
   followed by one blank line**, which is why no command adds a trailing blank
   itself.
9. `effect === 'gui'` → emit `gui`; `effect === 'hire'` → emit `hire`.

### Resolution rules — `resolve()`, `useCommands.ts:304-325`

Precedence matters and is deliberate:

```ts
const raw = input.trim()
if (!raw) return { lines: [], effect: 'noop' }
const lower = raw.toLowerCase().replace(/\s+/g, ' ')   // case- and space-insensitive

if (/^sudo\s+hire\s+rajdeep\b/.test(lower)) return hireCmd()   // 1. the easter egg
if (/^(hire|hire\s+me)$/.test(lower))        return hireCmd()   // 2. shortcuts
if (/^sudo\b/.test(lower))                   return sudoDenied(…) // 3. generic sudo

const [head] = lower.split(' ')
const found = registry.find((c) => c.name === head || c.aliases?.includes(head))
if (found) return found.run()
return /* command not found + hint */
```

- Input is lowercased and runs of whitespace collapsed, so `  SUDO   HIRE
  RAJDEEP ` works.
- The specific `sudo hire rajdeep` test runs **before** the generic `sudo`
  denial. Reordering these breaks the easter egg.
- `hire` / `hire me` are anchored exactly (`^…$`); `hire someone` falls through
  to not-found.
- Only the **first word** is dispatched. `skills --json` runs `skills`;
  arguments are parsed by no command except the `sudo` regexes.
- Unknown input returns an `err`-toned `rajsh: command not found: <raw>` — note
  it echoes the **original** casing, not the lowercased form — plus a hint
  pointing at `help`.

### The registry — 12 commands

| Name | Aliases | Hidden | Chip | Effect | Builder |
| --- | --- | --- | --- | --- | --- |
| `whoami` | — | no | yes | — | `whoami()` |
| `skills` | — | no | yes | — | `skillsCmd()` |
| `experience` | `exp`, `work` | no | yes | — | `experienceCmd()` |
| `projects` | `proj` | no | yes | — | `projectsCmd()` |
| `contact` | `email` | no | yes | — | `contactCmd()` |
| `help` | `?`, `man` | no | yes | — | `helpCmd(registry)` |
| `clear` | `cls` | no | yes | `clear` | inline |
| `gui` | — | **yes** | no | `gui` | inline |
| `ls` | — | **yes** | no | — | `lsCmd()` |
| `neofetch` | — | **yes** | no | — | `neofetchCmd()` |
| `go` | — | **yes** | no | — | inline |
| `exit` | — | **yes** | no | — | inline |

**Visibility rules:**
- `hidden: true` excludes a command from `help` (`all.filter((c) => !c.hidden)`)
  **and** from Tab completion (`names()` filters the same way). So `g<Tab>`
  does not complete to `gui`, by design.
- Aliases are dispatchable but never listed or completed.
- `chips` is a separate hand-maintained array of seven names. Adding a command
  does not add a chip.
- `helpCmd()` compensates by hand-writing `also: ls, neofetch, gui` and a
  teaser, `and somewhere in here: a way to hire me`. That string does not
  mention `go` or `exit`, and it is not derived from the registry — if you add
  a hidden command, this line will not update itself.

### Output-building rules

- Column widths are computed from the data, never hard-coded:
  `Math.max(...skills.map((s) => s.field.length)) + 2` in `skillsCmd()`,
  `Math.max(...socials.map((s) => s.label.length)) + 1` in `contactCmd()`,
  `Math.max(...visible.map((c) => c.name.length)) + 4` in `helpCmd()`. Add a
  long skill name and the struct realigns itself.
- Separators are inserted between items, not after them — the
  `i < arr.length - 1` guard appears in `skillsCmd`, `experienceCmd`,
  `projectsCmd` and `contactCmd`.
- Blank lines between records use the same guard, so there is no trailing gap.
- `skillsCmd()` derives the Go `json:` tag from the field name:
  `group.field.toLowerCase()`. `VersionControl` becomes `json:"versioncontrol"`
  — lowercase, not snake_case. That is the current behaviour, not an accident
  of formatting.
- `experienceCmd()` renders education and references **only if non-empty**
  (`if (education.length)`, `if (references.length)`), and always appends
  `contact details on request` after the referee list.
- `projectsCmd()` prefers `repo` over `url` (`p.repo || p.url`), shows the link
  with the scheme stripped for display (`url.replace(/^https?:\/\//, '')`) while
  keeping the full URL in `href`, and omits the link line entirely when neither
  field is set — which is the case for all six current projects, so no project
  link renders today.
- `neofetchCmd()` prints the gopher ASCII art beside a key/value table, padding
  the art column to 34 characters and iterating to
  `Math.max(art.length, rows.length)` so neither column truncates the other.
  **Derived value**: uptime is `profile.yearsExperience * 365` days.
- `contactCmd()` renders the `socials` array as a JSON object with aligned
  `// Label` comments, every value hyperlinked via `Segment.href`, and closes
  with a nudge toward `sudo hire rajdeep`.
- `whoami()` prints a box-drawing header, the headline, then each `profile.pitch`
  line as a `//` comment, then a call to action naming four commands.

## Workflow: the typewriter

`composables/useTypewriter.ts`. A queue plus a `setTimeout` pump. Defaults are
`charsPerTick: 4`, `tickMs: 16`, `lineGapMs: 42`; the shell overrides to
`5 / 12 / 34` and the boot to `6 / 14 / 70`.

Rules:

- **One line at a time.** `visibleLines` = all completed lines + the head line
  sliced to `currentChars`. `sliceSegments()` walks the `Segment[]` and clips
  mid-segment, so styling survives a partial reveal.
- **Per-line overrides win.** `instant: true` reveals a line whole;
  `gapMs` overrides `lineGapMs` for the pause *after* that line.
- **Reduced motion short-circuits everything**: `currentChars` starts at full
  length and inter-line gaps become 0. The flag is read **once at setup**
  (`window.matchMedia(...).matches`), so toggling the OS setting mid-session has
  no effect until reload.
- **No gap after the last line**: the pump passes `queue.length ? gap : 0`.
- **`skip()` is lossless.** It completes the head line and moves the entire
  remaining queue into `done` — output is never dropped, only fast-forwarded.
  This is what makes rule 3 of `run()` safe.
- **`clear()` is lossy and total** — buffer, queue and head all reset.
- Line ids come from a monotonic `seq` counter, used as the `v-for` key.
- The timer is cleared in `onBeforeUnmount`.
- `print()` only starts the pump if it is not already running
  (`if (!isTyping.value) pump()`), so concurrent `print` calls append rather
  than interleave.

## Workflow: keyboard handling

`TerminalShell.onKeydown`, `TerminalShell.vue:105-134`.

| Key | Rule |
| --- | --- |
| `↑` | From a fresh prompt (`historyIndex < 0`) jump to the newest entry; otherwise step back, clamped at 0 by `Math.max(0, …)`. No-op when history is empty. |
| `↓` | No-op unless already browsing. Stepping past the newest resets `historyIndex` to `-1` and **clears the input**. |
| `Tab` | Completes **only on a unique match** — `matches.length === 1 ? matches[0] : null`. Ambiguous prefixes do nothing, and no list of candidates is printed. Hidden commands are excluded. |
| `Ctrl+L` | `clear()`. Leaves the input text intact, unlike `Ctrl+C`. |
| `Ctrl+C` | `skip()` the animation **and** clear the input. Does not print `^C`. |

All five `preventDefault()`, so Tab does not move focus and Ctrl+L does not open
the browser's address bar.

**Click rule** (`onShellClick`): a click on an `<a>` or `<button>` is ignored
via `target.closest('a, button')` — so following a link or pressing a chip does
not also skip the animation. Otherwise: skip the boot if booting, skip the
typing if typing, then focus the input.

**Focus rule**: `focusInput()` only focuses at ≥640px
(`window.matchMedia('(min-width: 640px)').matches`). On phones the keyboard is
never forced open. The input also carries `autocomplete`, `autocapitalize`,
`autocorrect` and `spellcheck` all off, and `caret-transparent` because the
caret is drawn as a positioned `<span>` at `left: ${input.length}ch` — which is
why the font must be monospace for the caret to line up.

## Workflow: mode switching

`composables/useViewMode.ts`.

- Shared via `useState<ViewMode>('view-mode', () => 'terminal')` — SSR-safe and
  shared between `app.vue` and `pages/index.vue`.
- **Default is `terminal`**, always, including server-side.
- **Persistence rule**: on mount, read `rdsarkar:view-mode` and accept it only
  if it is exactly `'gui'` or `'terminal'`; anything else is ignored and the
  default stands. A `watch` then writes every subsequent change.
- Both the read and the write are wrapped in `try/catch` because private
  browsing throws on `localStorage` access. A visitor with storage blocked gets
  a working site with no persistence.
- The listener is registered inside `onMounted` under `import.meta.client`, so
  nothing touches `localStorage` during SSR.
- Consequence (see [KNOWN_ISSUES.md](KNOWN_ISSUES.md)): a returning GUI-mode
  visitor is served terminal HTML and switches after hydration — one frame of
  the wrong view.

**CRT rule**, `app.vue:15-21`: the glow and vignette render in both modes;
scanlines and flicker only in terminal mode. All four carry `no-print`.

## Workflow: the hire easter egg

The conversion path, and the only write path in the app.

Trigger (any of):
- `sudo hire rajdeep` typed in the shell
- `hire` or `hire me` typed in the shell
- the `sudo hire rajdeep` button in GUI mode (`GuiCv.vue:176-182`)

Sequence:

1. `hireCmd()` returns five lines of auth theatre plus `effect: 'hire'`.
2. `TerminalShell` emits `hire`; `pages/index.vue:12-19` runs `celebrate()`:
   ```ts
   confettiKey.value += 1      // forces a remount so a second trigger replays
   showConfetti.value = true
   showHire.value = true       // modal opens immediately, over the confetti
   window.setTimeout(() => { showConfetti.value = false }, 5200)
   ```
   **Rule: the confetti lifetime is 5200 ms**, chosen to outlast the CSS
   animation (`2.2–4.2s` duration + up to `1.1s` delay ≈ 5.3s worst case, so
   the very last pieces can be cut off). 110 pieces, colours cycled by
   `i % colors.length`, every other geometric property randomised per mount,
   and every fifth piece round (`i % 5 === 0 ? '50%' : '1px'`).
3. `HireModal` mounts, focuses the name field, and runs a four-state machine:
   `idle → sending → sent | error`.
4. **Submit gate**: the button is disabled unless `valid` *and* not already
   sending. `valid` = name > 1 char, email matches the regex, message > 4
   chars. `company` is never required.
5. On success the form is replaced by a `201 Created` confirmation that greets
   the visitor by first name only (`form.name.split(' ')[0]`) and offers the
   email address as an alternative.
6. **On failure nothing is lost**: the error state shows the message and a
   `mailto:` link pre-filled with name, company, email and the message body,
   both halves `encodeURIComponent`-escaped. The same link is offered
   unconditionally next to the submit button as "or open your mail client".
7. The modal closes on the `✕` button, a backdrop click, or `Escape`. Tab is
   trapped between the first and last focusable element. Closing does **not**
   clear the form state — the component unmounts, so a re-open starts fresh.

Server side: see [../API.md](../API.md). The request is first throttled (3 per
IP per 60 seconds, counted before the body is read), then validation is
repeated, then the payload is either forwarded to `NUXT_CONTACT_WEBHOOK_URL` or
logged. **A failed forward is caught and logged**, so the visitor still sees
success and the enquiry is not lost.

**Denial rule**: any other `sudo …` prints
`sudo: <arg>: command not found` in red plus a hint naming the one `sudo` that
works. With a bare `sudo`, the argument renders as the literal word `nothing`
(`arg || 'nothing'`).

## Calculations and derived values

| Value | Formula | Where |
| --- | --- | --- |
| neofetch uptime | `profile.yearsExperience * 365` days | `useCommands.ts:208` |
| neofetch role line | `${profile.role} (${profile.yearsExperience}y)` | `useCommands.ts:204` |
| Go struct column width | `max(field lengths) + 2` | `useCommands.ts:55` |
| contact comment column | `max(label lengths) + 1`, floored at 1 space | `useCommands.ts:159, 173` |
| help column width | `max(visible name lengths) + 4` | `useCommands.ts:290` |
| neofetch art column | padded to 34, rows to 8 | `useCommands.ts:219, 223` |
| JSON-LD `knowsAbout` | `skills.flatMap((s) => s.values)` — all 7 groups flattened | `pages/index.vue:35` |
| JSON-LD `sameAs` | `socials` filtered to `href.startsWith('http')` — excludes `mailto:`, `tel:` and `/resume.pdf` | `pages/index.vue:36-38` |
| mailto subject | `Role for ${profile.name}` | `HireModal.vue:16` |
| confetti geometry | width `6 + rand(6)`px, height `10 + rand(8)`px, drift `rand(220) - 110`px, rotation `rand(1080) - 360`deg, duration `2.2 + rand(2)`s, delay `rand(1.1)`s | `ConfettiBurst.vue:12-23` |
| `header` subtitle | `profile.role · profile.yearsExperience years · REST APIs & PostgreSQL` — the last two are **hard-coded in the template**, not from data | `pages/index.vue:84-88` |

## Dependencies between operations

- **Boot before shell.** `booted` gates the prompt, the chips (`:disabled="!booted"`)
  and command dispatch. Nothing accepts input until the boot finishes or is
  skipped.
- **`skip()` before `echo()`.** Running a command flushes pending output first,
  so the echoed prompt is never buried mid-animation.
- **`effect: 'clear'` before `print()`.** A `clear` must not print its own
  (empty) result, hence the early return.
- **`confettiKey` before `showConfetti`.** Incrementing the key first is what
  lets a second `sudo hire rajdeep` replay the animation instead of being a
  no-op on an already-mounted component.
- **`nextTick` before focus and before scroll.** `HireModal` awaits `nextTick`
  before focusing the name input; `scrollToBottom` wraps its `scrollTop`
  assignment in `nextTick` so the DOM has the new line.
- **`onMounted` before `localStorage`.** The persisted mode cannot be read
  during SSR, which is the root of the one-frame flash.
- **Content before SEO.** `pages/index.vue` builds JSON-LD from `data/cv.ts`
  at render time, so adding a skill changes the structured data with no other
  edit.
- **`socials` must contain `key: 'email'`.** `HireModal` looks it up for the
  `mailto:` fallback and falls back to an empty string if absent, which would
  silently produce a `mailto:?subject=…` link. Do not remove that entry.
- **`socials` must contain the résumé path.** Nothing type-checks that
  `/resume.pdf` exists in `public/`; the link just 404s if the file is removed.

## Where the rules live

| Rule set | File |
| --- | --- |
| content | `data/cv.ts` |
| command resolution, output building, visibility | `composables/useCommands.ts` |
| animation and timing | `composables/useTypewriter.ts` |
| mode default and persistence | `composables/useViewMode.ts` |
| input, history, completion, focus, dispatch order | `components/TerminalShell.vue` |
| boot pacing and completion detection | `components/TerminalBoot.vue` + `bootSequence` |
| conversion flow | `components/HireModal.vue`, `pages/index.vue` `celebrate()` |
| submission handling | `server/api/hire.post.ts` |
