# docs/USER_FLOWS.md

## There is one user

An anonymous public visitor — in practice a recruiter, hiring manager or fellow
engineer. There is **no registration, no login, no account, no role and no
permission system** in this application. Any document describing one is
describing CV content, not this site. See [../PROJECT.md](../PROJECT.md).

So there are no registration or login flows to document. What follows are the
real journeys, all verified against the components named.

## Entry

Every visitor lands on `/` — the only route. The server sends the terminal
shell plus a visually hidden full CV (`components/SeoContent.vue`).

Returning visitors who previously chose GUI mode are switched to it after
hydration, when `useViewMode` reads `rdsarkar:view-mode` in `onMounted`. They
see the terminal for one frame first (see [KNOWN_ISSUES.md](KNOWN_ISSUES.md)).

## Flow 1 — the terminal path (default)

```
land on /
   │
   ▼
boot sequence plays  ◀── 14 lines, ~2.5s, paced by bootSequence delays
   │
   ├── click anywhere ──▶ skip to end ──┐
   ├── type a command ──▶ skip to end ──┤   (the command is NOT run)
   └── wait for it      ───────────────▶┤
                                        ▼
                             "Server listening on :8080"
                             welcome lines + "Start with help."
                             prompt appears, focused if ≥640px
                                        │
                ┌───────────────────────┼───────────────────────┐
                ▼                       ▼                       ▼
        type a command           press a chip            press the toggle
        (↑/↓ history,            (7 buttons, no                  │
         Tab completion)          typing needed)                 ▼
                │                       │                   Flow 2 (GUI)
                └───────────┬───────────┘
                            ▼
                output types out, line by line
                (Ctrl+C to fast-forward, Ctrl+L to clear)
                            │
                            ▼
                   discovers the easter egg
                   via `help`'s teaser, the footer hint,
                   or `contact`'s closing nudge
                            │
                            ▼
                        Flow 3 (hire)
```

The expected reading order, which the copy actively steers:

1. `whoami` — `whoami()` closes with "run `skills`, `experience`, `projects` or
   `contact` next."
2. `skills` — the Go struct.
3. `experience` — roles, then education, then referees by name only.
4. `projects` — six entries.
5. `contact` — a JSON object of links, closing with "or type `sudo hire
   rajdeep` to open the form."
6. `sudo hire rajdeep` → Flow 3.

Three independent nudges point at the easter egg without naming it:
`helpCmd()`'s `and somewhere in here: a way to hire me`, the shell footer's
`there is one command that is not in help`, and `contactCmd()`'s explicit
mention.

### Dead ends and how they are handled

| Visitor does | Result |
| --- | --- |
| types nonsense | `rajsh: command not found: <input>` + `type help for the list.` |
| types `exit` | `There is no exit. There is only contact.` |
| types any other `sudo …` | red denial + a hint naming the one that works |
| presses Tab on an ambiguous prefix | nothing happens, no candidate list |
| presses `↑` with no history | nothing happens |
| submits an empty line | a bare prompt line is echoed |
| is on a phone | no keyboard forced open; chips carry the whole journey |
| has JavaScript disabled | the boot never starts, but the `sr-only` CV is in the HTML, so the content is readable by a reader/crawler. No visible CV renders. |

## Flow 2 — the GUI path

For visitors who do not want a terminal. Reached three ways: the top-right
`ModeToggle`, the "read the plain CV instead" link under the shell
(`pages/index.vue:96-105`), or the hidden `gui` command.

```
toggle / link / `gui` command
   │
   ▼
mode = 'gui'  ──▶ written to localStorage['rdsarkar:view-mode']
                  scanlines + flicker switch off; glow + vignette remain
   │
   ▼
GuiCv.vue renders, top to bottom:
   header   role · years, name, headline, location, availability,
            and the socials row (Email, Phone, GitHub, Location, Résumé)
   Summary  profile.summary
   Skills   7 groups as labelled chip rows
   Experience  timeline with a cyan node per role, highlights, stack tags
   Projects    6 cards in a 2-column grid (metric badge, tagline, stack)
   Education / References  side by side; referees name + title only,
                           "Contact details on request."
   CTA      "Hiring a Go engineer?" → [sudo hire rajdeep] [back to terminal]
   footer   "built with Nuxt 3 · content lives in data/cv.ts"
   │
   ├── press `sudo hire rajdeep` ──▶ Flow 3
   ├── press `back to terminal`  ──▶ Flow 1 (and the choice is persisted)
   ├── press the toggle          ──▶ Flow 1
   ├── Ctrl+P / print            ──▶ Flow 4
   └── press Résumé              ──▶ /resume.pdf
```

The choice persists across visits. GUI-mode visitors never see the boot
sequence again — `TerminalBoot` is only mounted in terminal mode, and `booted`
resets when they switch back, so returning to the terminal replays the boot.

## Flow 3 — hire (the conversion path)

The one flow that writes anything. Entered from the terminal (`sudo hire
rajdeep`, `hire`, `hire me`) or the GUI CTA button.

```
trigger
   │
   ├─(terminal only)─▶ auth theatre prints:
   │                   [sudo] password for recruiter: ********
   │                   ✓ authentication succeeded
   │                   POST /api/v1/offers  →  201 Created
   │                   🎉 Excellent choice. Opening the contact form…
   ▼
celebrate():  confetti fires (110 pieces, cleared after 5200ms)
              HireModal opens over it, name field focused
   │
   ▼
┌─ form: name* · company · email* · message* ───────────────────┐
│  "Open to backend and Golang roles. Tell me about the role     │
│   and I will reply within a couple of days."                   │
│  [send →]  disabled until name>1, valid email, message>4 chars │
│  "or open your mail client"  ← mailto:, always available       │
└────────────────────────────────────────────────────────────────┘
   │
   ├── Escape / ✕ / backdrop click ──▶ modal closes, nothing sent
   │
   ▼  press send →
state = 'sending'   button reads "sending…", disabled
   │
POST /api/hire
   │
   ├── 200 { ok: true, status: 201 }
   │      ▼
   │   state = 'sent'
   │   "201 Created"
   │   "Thanks, <FirstName>. Your message is in the queue."
   │   "Prefer email? <address>"
   │   [back to the terminal]
   │      │
   │      ▼  server side: forwarded to NUXT_CONTACT_WEBHOOK_URL,
   │         or console.info'd if unset — nothing is stored either way
   │
   └── 422 (invalid) / 500 (webhook failed) / network error / static deploy
          ▼
       state = 'error'
       "<message> Use email instead."   ← mailto: with the form pre-filled
       the form stays filled so nothing is retyped
```

Keyboard behaviour inside the modal: `Escape` closes; `Tab` and `Shift+Tab`
cycle within the dialog and cannot escape it; the name field has focus on open;
`role="dialog" aria-modal="true" aria-labelledby="hire-title"` is set.

A visitor who never trusts the form has three alternatives on screen at all
times: the `mailto:` link inside the modal, the Email entry in `contact` /
GUI header, and the phone number.

## Flow 4 — print / PDF

For a recruiter who wants paper or an attachment.

```
switch to GUI mode  (print styles only target GUI layout)
   │
   ▼
Ctrl+P
   │
   ▼
@media print in assets/css/main.css:
   .no-print hides the mode toggle, the CRT overlays and the CTA block
   html/body forced to white background, #111 text
   .print-plain (the GuiCv root) forces transparent backgrounds,
     #111 text, #ccc borders, no shadows
   │
   ▼
an ink-friendly CV
```

Alternative, and the better path for most: the **Résumé** link in the socials
row (and in `contact`) serves `public/resume.pdf` directly.

Printing from terminal mode is not styled for it. The CRT layers are hidden
(they carry `no-print`) but the terminal output itself prints as-is.

## Flow 5 — crawler / screen reader

```
GET /
   │
   ▼
SSR HTML contains:
   <title>, description, author, theme-color
   og:type/title/description/url/image, twitter:card + title/description/image
   <link rel="canonical" href="https://rdsarkar.com">
   <script type="application/ld+json"> Person { name, jobTitle, description,
     url, knowsAbout: [all 7 skill groups flattened],
     sameAs: [socials with http(s) hrefs] }
   the terminal shell (empty of content until JS runs)
   SeoContent.vue — the entire CV, sr-only:
     h2 name — role, headline, summary, location, availability
     h3 Contact  → all socials as links
     h3 Skills   → group: values
     h3 Experience → h4 per role, period/location/stack, highlight list
     h3 Projects → h4 per project, description, stack
     h3 Education → degree, school, period, note
   │
   ▼
robots.txt: User-agent: * / Allow: /   (no Sitemap directive, no sitemap.xml)
```

References are deliberately **absent** from `SeoContent.vue` — they appear only
in `GuiCv.vue` and the `experience` command, by name and title.

## Important navigation paths

There is no router navigation — one route, no links between pages. "Navigation"
is mode switching and in-page scrolling.

| From | To | Mechanism |
| --- | --- | --- |
| terminal | GUI | `ModeToggle`, the "read the plain CV instead" button, or `gui` |
| GUI | terminal | `ModeToggle` or the "back to terminal" button |
| anywhere | hire modal | `sudo hire rajdeep` / `hire` / `hire me` / the GUI CTA |
| hire modal | closed | `✕`, backdrop click, `Escape`, or "back to the terminal" after success |
| anywhere | PDF | the Résumé link in `socials` (GUI header and `contact` output) → `/resume.pdf` |
| anywhere | GitHub | the GitHub link in `socials` → opens in a new tab |
| anywhere | email client | any Email link, or the modal's `mailto:` fallback |
| anywhere | maps | the Location link in `socials` |

All external links open with `target="_blank" rel="noopener noreferrer"`.

Scroll behaviour: the terminal pane is a fixed-height scroll region
(`clamp(360px, 58vh, 620px)`) that auto-scrolls to the newest line whenever
`visibleLines.length` changes. GUI mode is a normal document scroll.

## Related

- [BUSINESS_LOGIC.md](BUSINESS_LOGIC.md) — the rules behind each step
- [../API.md](../API.md) — the submission contract
- [KNOWN_ISSUES.md](KNOWN_ISSUES.md) — the rough edges in these flows
