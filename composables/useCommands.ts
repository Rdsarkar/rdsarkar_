import {
  education,
  experience,
  profile,
  projects,
  references,
  skills,
  socials,
} from '~/data/cv'
import type { CommandResult, CommandSpec, LineInput, Segment } from '~/types/terminal'

const blank = (): LineInput => ''

const kw = (t: string): Segment => ({ t, tone: 'keyword' })
const ty = (t: string): Segment => ({ t, tone: 'type' })
const fld = (t: string): Segment => ({ t, tone: 'field' })
const str = (t: string): Segment => ({ t, tone: 'string' })
const dim = (t: string): Segment => ({ t, tone: 'dim' })
const cmt = (t: string): Segment => ({ t, tone: 'comment' })
const acc = (t: string): Segment => ({ t, tone: 'accent' })
const ok = (t: string): Segment => ({ t, tone: 'ok' })

const pad = (s: string, width: number) => s + ' '.repeat(Math.max(0, width - s.length))

/* ------------------------------------------------------------------ whoami */

function whoami(): CommandResult {
  const lines: LineInput[] = [
    [acc('┌─ '), { t: profile.name, tone: 'bold' }, dim('  ·  '), { t: `${profile.role}`, tone: 'accent' }],
    [acc('│ '), dim(`${profile.yearsExperience} years experience  ·  ${profile.location}`)],
    [acc('└─ '), dim(profile.availability)],
    blank(),
    [{ t: profile.headline }],
    blank(),
  ]
  for (const p of profile.pitch) lines.push([dim('// '), cmt(p)])
  lines.push(blank())
  lines.push([
    dim('run '),
    acc('skills'),
    dim(', '),
    acc('experience'),
    dim(', '),
    acc('projects'),
    dim(' or '),
    acc('contact'),
    dim(' next.'),
  ])
  return { lines }
}

/* ------------------------------------------------------------------ skills */

function skillsCmd(): CommandResult {
  const width = Math.max(...skills.map((s) => s.field.length)) + 2
  const lines: LineInput[] = [
    [cmt('// internal/skills/skills.go')],
    [kw('package'), { t: ' skills' }],
    blank(),
    [kw('type'), { t: ' ' }, ty('Skills'), { t: ' ' }, kw('struct'), { t: ' {' }],
  ]

  for (const group of skills) {
    lines.push([
      { t: '    ' },
      fld(pad(group.field, width)),
      ty(pad(group.type, 10)),
      dim('`json:"'),
      str(group.field.toLowerCase()),
      dim('"`'),
    ])
  }
  lines.push([{ t: '}' }])
  lines.push(blank())
  lines.push([cmt('// values')])
  lines.push([ty('Skills'), { t: '{' }])
  for (const group of skills) {
    lines.push([
      { t: '    ' },
      fld(group.field),
      { t: ': ' },
      ty('[]string'),
      { t: '{' },
      ...group.values.flatMap((v, i): Segment[] => [
        str(`"${v}"`),
        ...(i < group.values.length - 1 ? [{ t: ', ' } as Segment] : []),
      ]),
      { t: '},' },
    ])
  }
  lines.push([{ t: '}' }])
  return { lines }
}

/* -------------------------------------------------------------- experience */

function experienceCmd(): CommandResult {
  const lines: LineInput[] = [[cmt(`// ${experience.length} roles, most recent first`)], blank()]
  experience.forEach((job, i) => {
    lines.push([acc('▌ '), { t: job.role, tone: 'bold' }])
    lines.push([acc('▌ '), { t: job.company, tone: 'accent' }, dim(`  ·  ${job.period}  ·  ${job.location}`)])
    lines.push([acc('▌ '), dim('stack: '), ...job.stack.flatMap((s, j): Segment[] => [
      str(s),
      ...(j < job.stack.length - 1 ? [dim(' · ')] : []),
    ])])
    lines.push([acc('▌')])
    for (const h of job.highlights) {
      lines.push([acc('▌ '), ok('+ '), { t: h }])
    }
    if (i < experience.length - 1) lines.push(blank())
  })

  if (education.length) {
    lines.push(blank())
    lines.push([cmt('// education')])
    for (const e of education) {
      lines.push([{ t: e.degree, tone: 'bold' }, dim(`  ·  ${e.school}  ·  ${e.period}`)])
      if (e.note) lines.push([dim('  '), cmt(e.note)])
    }
  }
  if (references.length) {
    lines.push(blank())
    lines.push([cmt('// references')])
    for (const r of references) {
      lines.push([dim('  · '), { t: r.name, tone: 'bold' }, dim(` — ${r.title}`)])
    }
    lines.push([dim('  '), cmt('contact details on request')])
  }
  return { lines }
}

/* ---------------------------------------------------------------- projects */

function projectsCmd(): CommandResult {
  const lines: LineInput[] = []
  projects.forEach((p, i) => {
    lines.push([
      acc('▸ '),
      { t: p.name, tone: 'bold' },
      dim('  — '),
      { t: p.tagline, tone: 'accent' },
      ...(p.metric ? [dim(`  [${p.metric}]`)] : []),
    ])
    lines.push([dim('  '), { t: p.description }])
    lines.push([
      dim('  stack: '),
      ...p.stack.flatMap((s, j): Segment[] => [str(s), ...(j < p.stack.length - 1 ? [dim(' · ')] : [])]),
    ])
    const url = p.repo || p.url
    if (url) lines.push([dim('  '), { t: url.replace(/^https?:\/\//, ''), tone: 'link', href: url }])
    if (i < projects.length - 1) lines.push(blank())
  })
  return { lines }
}

/* ----------------------------------------------------------------- contact */

function contactCmd(): CommandResult {
  const width = Math.max(...socials.map((s) => s.label.length)) + 1
  const lines: LineInput[] = [
    [cmt('// GET /api/v1/contact  →  200 OK')],
    [{ t: '{' }],
  ]
  socials.forEach((s, i) => {
    lines.push([
      { t: '  ' },
      dim('"'),
      fld(s.key),
      dim('"'),
      { t: ': ' },
      { t: `"${s.value}"`, tone: 'link', href: s.href },
      { t: i < socials.length - 1 ? ',' : '' },
      { t: ' '.repeat(Math.max(1, width - s.label.length)) },
      cmt(`// ${s.label}`),
    ])
  })
  lines.push([{ t: '}' }])
  lines.push(blank())
  lines.push([dim('or type '), acc('sudo hire rajdeep'), dim(' to open the form.')])
  return { lines }
}

/* -------------------------------------------------------------------- misc */

function lsCmd(): CommandResult {
  return {
    lines: [
      [
        acc('main.go  '),
        acc('go.mod  '),
        acc('go.sum  '),
        { t: 'internal/  ', tone: 'keyword' },
        { t: 'migrations/  ', tone: 'keyword' },
        { t: 'resume.pdf' },
      ],
      [dim('total 6  ·  1 placeholder résumé, 0 regrets')],
    ],
  }
}

function neofetchCmd(): CommandResult {
  const rows: [string, string][] = [
    ['user', profile.name],
    ['role', `${profile.role} (${profile.yearsExperience}y)`],
    ['shell', 'rajdeep.go'],
    ['runtime', 'go1.23.4 linux/amd64'],
    ['db', 'PostgreSQL 16'],
    ['uptime', `${profile.yearsExperience * 365} days of backend`],
    ['theme', 'gopher-cyan on #0d1117'],
  ]
  const art = [
    '   ,_---~~~~~----._   ',
    '  _,,_,*^____      _____``*g*\\"*,',
    ' / __/ /`     `\\ / \\^`__/ _, \\ ',
    '/ (_  ___\\ `     / /`  (___,/  ',
    ' \\ _(__ \\    | |   /  __)      ',
    '  \\___/  \\___/ \\___/           ',
  ]
  const width = 8
  const lines: LineInput[] = []
  const height = Math.max(art.length, rows.length)
  for (let i = 0; i < height; i++) {
    const segs: Segment[] = [acc(pad(art[i] ?? '', 34))]
    const row = rows[i]
    if (row) {
      segs.push(fld(pad(row[0], width)), dim('· '), { t: row[1] })
    }
    lines.push(segs)
  }
  return { lines }
}

function sudoDenied(arg: string): CommandResult {
  return {
    lines: [
      [{ t: `sudo: ${arg || 'nothing'}: command not found`, tone: 'err' }],
      [dim('hint: the only sudo that works here is '), acc('sudo hire rajdeep')],
    ],
  }
}

function hireCmd(): CommandResult {
  return {
    lines: [
      [ok('[sudo] password for recruiter: '), dim('********')],
      [ok('✓ '), { t: 'authentication succeeded' }],
      [acc('POST /api/v1/offers'), dim('  →  '), ok('201 Created')],
      blank(),
      [{ t: '  🎉  Excellent choice. Opening the contact form…', tone: 'accent' }],
    ],
    effect: 'hire',
  }
}

/* ---------------------------------------------------------------- registry */

export function useCommands() {
  const registry: CommandSpec[] = [
    { name: 'whoami', description: 'who is this guy', run: whoami },
    { name: 'skills', description: 'the Skills struct', run: skillsCmd },
    {
      name: 'experience',
      // Derived, so it can never drift from the data again.
      description: `${profile.yearsExperience} years, ${experience.length} ${experience.length === 1 ? 'role' : 'roles'}`,
      aliases: ['exp', 'work'],
      run: experienceCmd,
    },
    { name: 'projects', description: 'things I shipped', aliases: ['proj'], run: projectsCmd },
    { name: 'contact', description: 'how to reach me', aliases: ['email'], run: contactCmd },
    { name: 'help', description: 'list commands', aliases: ['?', 'man'], run: () => helpCmd(registry) },
    { name: 'clear', description: 'wipe the screen', aliases: ['cls'], run: () => ({ lines: [], effect: 'clear' }) },
    { name: 'gui', description: 'switch to GUI mode', hidden: true, run: () => ({ lines: [[dim('rendering GUI…')]], effect: 'gui' }) },
    { name: 'ls', description: 'list files', hidden: true, run: lsCmd },
    { name: 'neofetch', description: 'system info', hidden: true, run: neofetchCmd },
    {
      name: 'go',
      description: 'go version',
      hidden: true,
      run: () => ({ lines: [[{ t: 'go version go1.23.4 linux/amd64' }]] }),
    },
    {
      name: 'exit',
      description: 'leave',
      hidden: true,
      run: () => ({
        lines: [[dim('There is no exit. There is only '), acc('contact'), dim('.')]],
      }),
    },
  ]

  /** Commands shown as clickable chips under the terminal. */
  const chips = ['whoami', 'skills', 'experience', 'projects', 'contact', 'help', 'clear']

  function helpCmd(all: CommandSpec[]): CommandResult {
    const visible = all.filter((c) => !c.hidden)
    const width = Math.max(...visible.map((c) => c.name.length)) + 4
    const lines: LineInput[] = [
      [cmt('// available commands')],
      blank(),
      ...visible.map((c): Segment[] => [acc(pad(c.name, width)), dim(c.description)]),
      blank(),
      [dim('also: '), { t: 'ls, neofetch, gui' }, dim('  ·  ↑/↓ for history  ·  Tab to complete')],
      [dim('and somewhere in here: '), { t: 'a way to hire me', tone: 'warn' }],
    ]
    return { lines }
  }

  const names = () => registry.filter((c) => !c.hidden).map((c) => c.name)

  function resolve(input: string): CommandResult {
    const raw = input.trim()
    if (!raw) return { lines: [], effect: 'noop' }

    const lower = raw.toLowerCase().replace(/\s+/g, ' ')

    // easter egg, matched before the generic sudo handler
    if (/^sudo\s+hire\s+rajdeep\b/.test(lower)) return hireCmd()
    if (/^(hire|hire\s+me)$/.test(lower)) return hireCmd()
    if (/^sudo\b/.test(lower)) return sudoDenied(lower.replace(/^sudo\s*/, ''))

    const [head] = lower.split(' ')
    const found = registry.find((c) => c.name === head || c.aliases?.includes(head))
    if (found) return found.run()

    return {
      lines: [
        [{ t: `rajsh: command not found: ${raw}`, tone: 'err' }],
        [dim('type '), acc('help'), dim(' for the list.')],
      ],
    }
  }

  /** Tab completion over visible command names. */
  function complete(prefix: string): string | null {
    const p = prefix.trim().toLowerCase()
    if (!p) return null
    const matches = names().filter((n) => n.startsWith(p))
    return matches.length === 1 ? matches[0] : null
  }

  return { registry, chips, resolve, complete, names }
}
