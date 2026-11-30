# DATABASE.md

## There is no database

Verified by inspection of the whole repository:

- No database driver, ORM or query builder in `package.json` (which has **no**
  runtime dependencies at all).
- No `prisma/`, `drizzle/`, `migrations/`, `models/`, `entities/` or `seeds/`
  directory.
- No connection string, no `DATABASE_URL`, no database env var —
  `.env.example` declares exactly one variable, `NUXT_CONTACT_WEBHOOK_URL`.
- The single server route, `server/api/hire.post.ts`, performs no persistence:
  it validates, then either `POST`s to a webhook or `console.info`s.

Statements about PostgreSQL on the site are **CV content**, not this app's
infrastructure:

- `data/cv.ts` → `skills` lists `PostgreSQL`, `MySQL`, `GORM`.
- `data/cv.ts` → `bootSequence` prints
  `INFO postgres connected host=localhost db=rajdeep`. This line is cosmetic
  theatre; nothing connects to anything.
- `composables/useCommands.ts` → `neofetchCmd()` reports `db · PostgreSQL 16`.

Do not add a database, a migration tool, or database documentation on the
strength of those strings.

## The content model (what stands in for a schema)

All data is a typed, compile-time TypeScript module: `data/cv.ts`. It is
imported directly by `composables/useCommands.ts`, `components/GuiCv.vue`,
`components/SeoContent.vue`, `components/TerminalBoot.vue`, `pages/index.vue`
and `app.vue`.

### Exported collections

| Export | Type | Count (current) | Consumed by |
| --- | --- | --- | --- |
| `profile` | object literal, `as const` | 1 | `whoami`, `neofetch`, `GuiCv`, `SeoContent`, `HireModal`, `pages/index.vue` |
| `skills` | `SkillGroup[]` | 7 groups | `skills` command, `GuiCv`, `SeoContent`, JSON-LD `knowsAbout` |
| `experience` | `Job[]` | 1 role | `experience` command, `GuiCv`, `SeoContent` |
| `projects` | `Project[]` | 6 | `projects` command, `GuiCv`, `SeoContent` |
| `education` | inferred object array | 3 | `experience` command, `GuiCv`, `SeoContent` |
| `references` | inferred object array | 2 | `experience` command, `GuiCv` |
| `socials` | `SocialLink[]` | 5 | `contact` command, `GuiCv`, `SeoContent`, JSON-LD `sameAs`, `HireModal` |
| `seo` | object literal | 1 | `pages/index.vue`, `app.vue` |
| `bootSequence` | typed array | 14 lines | `TerminalBoot.vue` |

### Declared interfaces

From `data/cv.ts`:

```ts
interface SkillGroup { field: string; type: string; values: string[] }

interface Job {
  company: string; role: string; period: string; location: string
  stack: string[]; highlights: string[]
}

interface Project {
  name: string; tagline: string; description: string; stack: string[]
  url?: string; repo?: string; metric?: string
}

interface SocialLink { label: string; value: string; href: string; key: string }
```

`profile` has no declared interface; its shape is inferred and frozen with
`as const`. Fields in use: `name`, `role`, `yearsExperience`, `headline`,
`location`, `availability`, `summary`, `pitch`.

`education` entries use `{ school, degree, period, note? }` — `note` is read
conditionally (`if (e.note)`), the rest unconditionally.

`bootSequence` entries are
`{ text: string; delay: number; tone?: 'cmd' | 'dim' | 'ok' | 'warn' | 'accent' }`.

### Transport / view types

`types/terminal.ts` holds the types that move data from a command to the screen.
These are not stored anywhere; they exist only in memory during a render.

```ts
type Tone = 'default' | 'cmd' | 'dim' | 'ok' | 'warn' | 'err' | 'accent'
          | 'bold' | 'keyword' | 'type' | 'field' | 'string' | 'comment' | 'link'

interface Segment      { t: string; tone?: Tone; href?: string }
interface TerminalLine { id: number; segs: Segment[]; instant?: boolean; gapMs?: number }
interface LineSpec     { segs: LineInput; gapMs?: number; instant?: boolean }
type     LineInput     = string | Segment[]
type     PrintInput    = LineInput | LineSpec
interface CommandResult{ lines: LineInput[]; effect?: 'clear' | 'gui' | 'hire' | 'noop' }
interface CommandSpec  { name: string; description: string; hidden?: boolean
                         aliases?: string[]; run: () => CommandResult }
```

### Request type

`server/api/hire.post.ts` declares `HireBody` locally:
`{ name?: string; email?: string; company?: string; message?: string }`.
See [API.md](API.md).

## Relationships

There are no foreign keys, because there are no tables. The implicit links
between collections, all resolved at render time:

| From | To | How | Where |
| --- | --- | --- | --- |
| `socials[].key === 'email'` | `HireModal` mailto target | `socials.find((s) => s.key === 'email')?.value` | `components/HireModal.vue:13` |
| `skills[].values` | JSON-LD `knowsAbout` | `skills.flatMap((s) => s.values)` | `pages/index.vue:35` |
| `socials[].href` starting `http` | JSON-LD `sameAs` | `.filter(…).map(…)` | `pages/index.vue:36-38` |
| `skills[].field` | Go struct field + `json:"…"` tag | `group.field.toLowerCase()` | `composables/useCommands.ts:63-72` |
| `projects[].repo \|\| projects[].url` | the project link | `const url = p.repo \|\| p.url` | `composables/useCommands.ts:149` |
| `profile.yearsExperience` | `neofetch` uptime | `profile.yearsExperience * 365` | `composables/useCommands.ts:208` |
| `socials[].value === '/resume.pdf'` | `public/resume.pdf` | path convention only — **not type-checked** | `data/cv.ts:209` |

## "Indexes and constraints"

No database constraints exist. The equivalent guarantees are:

- **Type constraints**: `SkillGroup`, `Job`, `Project`, `SocialLink` are
  enforced by `vue-tsc` at `npm run typecheck`, which currently passes clean.
- **`as const` on `profile`** prevents accidental mutation of profile fields.
- **Uniqueness**: `v-for` keys assume uniqueness and are not enforced —
  `GuiCv.vue` keys experience on `job.company + job.period`, projects on
  `p.name`, education on `e.school`, socials on `s.key`. Two entries sharing a
  key would produce a Vue duplicate-key warning. `SeoContent.vue` keys
  experience on `job.company` alone, which breaks if one company appears twice.
- **Unvalidated references**: nothing checks that `socials[].href` resolves, or
  that the `/resume.pdf` entry matches a file in `public/`.

## Migrations

None, and none are needed. "Migrating" content means editing `data/cv.ts` and
redeploying; the types will tell you what you broke.

`bootSequence` prints a `migrations`-flavoured narrative and `lsCmd()` lists a
`migrations/` directory. Neither exists on disk.

## Important data flows

1. **Build time** — `data/cv.ts` is bundled into both the server and client
   chunks. There is no runtime content fetch, so a content change requires a
   rebuild and redeploy.
2. **SSR** — `pages/index.vue` reads `profile`, `seo`, `skills` and `socials` to
   produce meta tags and JSON-LD; `SeoContent.vue` renders the full CV
   `sr-only`. Both land in the server HTML.
3. **Client** — `useCommands()` builds `Segment[]` lines on demand, per command
   invocation. Nothing is cached; `whoami` recomputes its lines every time.
4. **Submission** — the only data that flows *into* the system. It is held in a
   `ref` in `HireModal.vue`, `POST`ed to `/api/hire`, and from there either
   forwarded to a webhook or written to the server log and dropped. Nothing is
   stored. See [docs/SECURITY.md](docs/SECURITY.md) for what that means for
   deliverability and privacy.
5. **Browser persistence** — one key, `rdsarkar:view-mode`, holding
   `'terminal'` or `'gui'` (`composables/useViewMode.ts`). No cookies are set by
   this application.
