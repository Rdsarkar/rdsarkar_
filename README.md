# rajdeep.go — terminal CV

A personal CV site that behaves like a Go program running in a terminal. Nuxt 3,
Composition API, TypeScript, Tailwind CSS.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run preview  # serve the build
npm run typecheck
```

## What it does

- **Boot sequence.** On load it fakes `go run rajdeep.go`: module downloads,
  compile lines, migrations, then `Server listening on :8080`. Click to skip.
- **Interactive shell.** Type `whoami`, `skills`, `experience`, `projects`,
  `contact`, `help`, `clear`. Hidden extras: `ls`, `neofetch`, `go`, `gui`, `exit`.
  Arrow keys walk the history, Tab completes, Ctrl+L clears, Ctrl+C interrupts
  the typing animation.
- **Command chips** under the terminal, so a recruiter never has to type.
- **GUI mode.** The toggle in the top right swaps the terminal for a plain,
  scrollable, printable CV. The choice is remembered in `localStorage`.
- **Skills as a Go struct.** The `skills` command prints a real-looking
  `type Skills struct { ... }` with syntax colouring, then its values.
- **Easter egg.** `sudo hire rajdeep` (or the button in GUI mode) fires confetti
  and opens the contact form. Any other `sudo` gets told off.
- **CRT treatment.** Scanlines, vignette, cyan bloom and a slow flicker, all
  disabled under `prefers-reduced-motion`.

## Editing the content

Everything lives in [`data/cv.ts`](data/cv.ts): profile, skills, experience,
projects, education, references, social links, SEO strings and the boot sequence
itself. No component needs touching to change the text.

The content is taken from `CV_RAJDEEP.pdf`, which is also served as
`public/resume.pdf` behind the Résumé link. One thing still needs a decision:
`profile.yearsExperience` is `4`, while the CV dates run from September 2021.
Bump it when you want the two to agree.

The canonical URL and all Open Graph tags point at `https://rdsarkar.com`.

Referees appear by name and title only. Their phone numbers and email addresses
are kept off the public site on purpose; send them privately when asked.

## Layout

```
app.vue                  CRT overlays + head defaults
pages/index.vue          mode switching, SEO meta, JSON-LD, confetti wiring
components/
  TerminalWindow.vue     window chrome
  TerminalBoot.vue       the go-run boot sequence
  TerminalShell.vue      prompt, history, completion, command dispatch
  TerminalLine.vue       renders one styled line
  CommandChips.vue       clickable commands
  ModeToggle.vue         terminal ⇄ GUI
  GuiCv.vue              the plain CV
  HireModal.vue          contact form
  ConfettiBurst.vue      the celebration
composables/
  useCommands.ts         command registry and output builders
  useTypewriter.ts       queued character-by-character printing
  useViewMode.ts         persisted terminal/GUI state
data/cv.ts               all content
server/api/hire.post.ts  contact form endpoint
types/terminal.ts        line and command types
```

### Adding a command

Add an entry to the `registry` array in [`composables/useCommands.ts`](composables/useCommands.ts):

```ts
{ name: 'uptime', description: 'how long I have been at this', run: () => ({
  lines: [[{ t: '4 years, still enjoying it', tone: 'accent' }]],
}) }
```

Set `hidden: true` to keep it out of `help` and the chip row. Add the name to
`chips` to give it a button.

## Contact form

`POST /api/hire` validates the submission and logs it. Set
`NUXT_CONTACT_WEBHOOK_URL` to forward it to Slack, Discord, Zapier or Formspree
instead. The form also offers a `mailto:` fallback if the request fails.

## Deploying to rdsarkar.com

The site is a standard Nitro build, so any of these work:

- **Any Node host** (VPS, Render, Fly, Railway, Coolify). `npm run build`, then
  `node .output/server/index.mjs`, with a reverse proxy in front on port 3000.
  Keeps the contact endpoint working.
- **Netlify** — `netlify.toml` is included and Nitro writes the Netlify output.
- **Static hosting** (GitHub Pages, S3, Cloudflare Pages, plain Nginx) — run
  `npm run generate` and upload `.output/public`. There is no server in this
  mode, so `/api/hire` will not exist and the form falls back to `mailto:`.

Point the `rdsarkar.com` DNS A or CNAME record at whichever host you pick.

Set `NUXT_CONTACT_WEBHOOK_URL` in the host's environment if you want form
submissions delivered somewhere. On a static deploy, swap the form's submit for
a hosted form service instead.

### systemd unit for a VPS

```ini
[Unit]
Description=rdsarkar.com
After=network.target

[Service]
WorkingDirectory=/srv/rdsarkar
Environment=PORT=3000
Environment=NUXT_CONTACT_WEBHOOK_URL=
ExecStart=/usr/bin/node .output/server/index.mjs
Restart=always

[Install]
WantedBy=multi-user.target
```
