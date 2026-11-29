export type Tone =
  | 'default'
  | 'cmd'
  | 'dim'
  | 'ok'
  | 'warn'
  | 'err'
  | 'accent'
  | 'bold'
  | 'keyword'
  | 'type'
  | 'field'
  | 'string'
  | 'comment'
  | 'link'

/** One styled run of text inside a terminal line. */
export interface Segment {
  t: string
  tone?: Tone
  /** Optional href -- rendered as an anchor. */
  href?: string
}

export interface TerminalLine {
  id: number
  segs: Segment[]
  /** Skip the character-by-character reveal for this line. */
  instant?: boolean
  /** Pause before the next line starts, in milliseconds. */
  gapMs?: number
}

export type LineInput = string | Segment[]

/** A line plus per-line timing overrides. */
export interface LineSpec {
  segs: LineInput
  /** Pause before the next line starts, in milliseconds. */
  gapMs?: number
  instant?: boolean
}

export type PrintInput = LineInput | LineSpec

export interface CommandResult {
  lines: LineInput[]
  /** Side effects the shell should run after printing. */
  effect?: 'clear' | 'gui' | 'hire' | 'noop'
}

export interface CommandSpec {
  name: string
  /** Shown by `help` and in the chip row. */
  description: string
  /** Hide from help/chips (easter eggs). */
  hidden?: boolean
  aliases?: string[]
  run: () => CommandResult
}
