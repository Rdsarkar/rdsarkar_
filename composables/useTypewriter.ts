import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import type { LineInput, LineSpec, PrintInput, Segment, TerminalLine } from '~/types/terminal'

const isLineSpec = (v: PrintInput): v is LineSpec =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && 'segs' in v

const toSegments = (input: LineInput): Segment[] =>
  typeof input === 'string' ? [{ t: input }] : input

const lineLength = (segs: Segment[]) => segs.reduce((n, s) => n + s.t.length, 0)

/** Reveal the first `chars` characters of a line, segment by segment. */
const sliceSegments = (segs: Segment[], chars: number): Segment[] => {
  if (chars <= 0) return []
  const out: Segment[] = []
  let left = chars
  for (const seg of segs) {
    if (left <= 0) break
    if (seg.t.length <= left) {
      out.push(seg)
      left -= seg.t.length
    } else {
      out.push({ ...seg, t: seg.t.slice(0, left) })
      left = 0
    }
  }
  return out
}

export interface TypewriterOptions {
  /** Characters revealed per frame while typing. */
  charsPerTick?: number
  /** Milliseconds between frames. */
  tickMs?: number
  /** Pause between lines, in milliseconds. */
  lineGapMs?: number
}

/**
 * Queue-driven typing animation. Lines are printed one after another;
 * the line in flight is revealed character by character.
 */
export function useTypewriter(options: TypewriterOptions = {}) {
  const charsPerTick = options.charsPerTick ?? 4
  const tickMs = options.tickMs ?? 16
  const lineGapMs = options.lineGapMs ?? 42

  const done = ref<TerminalLine[]>([])
  const current = shallowRef<TerminalLine | null>(null)
  const currentChars = ref(0)
  const queue = shallowRef<TerminalLine[]>([])
  const isTyping = ref(false)

  let timer: ReturnType<typeof setTimeout> | null = null
  let seq = 0
  let reduceMotion = false

  if (typeof window !== 'undefined' && window.matchMedia) {
    reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }

  const visibleLines = computed<TerminalLine[]>(() => {
    const live = current.value
    if (!live) return done.value
    return [...done.value, { ...live, segs: sliceSegments(live.segs, currentChars.value) }]
  })

  const stopTimer = () => {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
  }

  const finishCurrent = () => {
    if (current.value) {
      done.value = [...done.value, current.value]
      current.value = null
      currentChars.value = 0
    }
  }

  const pump = () => {
    stopTimer()
    if (!current.value) {
      const [next, ...rest] = queue.value
      if (!next) {
        isTyping.value = false
        return
      }
      queue.value = rest
      current.value = next
      currentChars.value = next.instant || reduceMotion ? lineLength(next.segs) : 0
      isTyping.value = true
    }

    const total = lineLength(current.value.segs)
    if (currentChars.value >= total) {
      const gap = current.value.gapMs ?? lineGapMs
      finishCurrent()
      timer = setTimeout(pump, queue.value.length ? (reduceMotion ? 0 : gap) : 0)
      return
    }

    currentChars.value = Math.min(total, currentChars.value + charsPerTick)
    timer = setTimeout(pump, tickMs)
  }

  /** Append lines to the print queue. */
  const print = (lines: PrintInput[], opts: { instant?: boolean } = {}) => {
    const mapped = lines.map((l): TerminalLine => {
      if (isLineSpec(l)) {
        return {
          id: ++seq,
          segs: toSegments(l.segs),
          instant: l.instant ?? opts.instant,
          gapMs: l.gapMs,
        }
      }
      return { id: ++seq, segs: toSegments(l), instant: opts.instant }
    })
    queue.value = [...queue.value, ...mapped]
    if (!isTyping.value) pump()
  }

  /** Dump everything still queued, instantly. */
  const skip = () => {
    stopTimer()
    if (current.value) {
      currentChars.value = lineLength(current.value.segs)
      finishCurrent()
    }
    if (queue.value.length) {
      done.value = [...done.value, ...queue.value]
      queue.value = []
    }
    isTyping.value = false
  }

  const clear = () => {
    stopTimer()
    done.value = []
    queue.value = []
    current.value = null
    currentChars.value = 0
    isTyping.value = false
  }

  onBeforeUnmount(stopTimer)

  return { visibleLines, isTyping, print, skip, clear }
}
