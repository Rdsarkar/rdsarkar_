<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { PrintInput, Segment } from '~/types/terminal'

const emit = defineEmits<{ gui: []; hire: [] }>()

const { chips, resolve, complete } = useCommands()
const { visibleLines, isTyping, print, skip, clear } = useTypewriter({
  charsPerTick: 5,
  tickMs: 12,
  lineGapMs: 34,
})

const booted = ref(false)
const input = ref('')
const history = ref<string[]>([])
const historyIndex = ref(-1)
const inputEl = ref<HTMLInputElement | null>(null)
const scrollEl = ref<HTMLElement | null>(null)
const bootEl = ref<{ skip: () => void } | null>(null)

const prompt = 'rajdeep@cv:~$'
const busy = computed(() => isTyping.value || !booted.value)

function scrollToBottom() {
  nextTick(() => {
    const el = scrollEl.value
    if (el) el.scrollTop = el.scrollHeight
  })
}

watch(() => visibleLines.value.length, scrollToBottom)
watch(booted, (v) => {
  if (v) {
    scrollToBottom()
    focusInput()
  }
})

function focusInput() {
  if (window.matchMedia('(min-width: 640px)').matches) inputEl.value?.focus()
}

function onBootDone() {
  booted.value = true
  print([
    '',
    [
      { t: 'Welcome. This CV is a program. ', tone: 'default' },
      { t: 'Type a command, or tap a chip below.', tone: 'dim' },
    ] satisfies Segment[],
    [{ t: 'Start with ', tone: 'dim' }, { t: 'help', tone: 'accent' }, { t: '.', tone: 'dim' }],
    '',
  ] satisfies PrintInput[])
}

function echo(cmd: string) {
  print(
    [
      [
        { t: `${prompt} `, tone: 'accent' },
        { t: cmd, tone: 'bold' },
      ] satisfies Segment[],
    ],
    { instant: true },
  )
}

function run(raw: string) {
  const cmd = raw.trim()
  if (!booted.value) {
    bootEl.value?.skip()
    return
  }
  if (!cmd) {
    echo('')
    return
  }

  skip()
  echo(cmd)

  if (history.value[history.value.length - 1] !== cmd) history.value.push(cmd)
  historyIndex.value = -1

  const result = resolve(cmd)

  if (result.effect === 'clear') {
    clear()
    return
  }

  print([...result.lines, ''])

  if (result.effect === 'gui') emit('gui')
  if (result.effect === 'hire') emit('hire')
}

function submit() {
  const cmd = input.value
  input.value = ''
  run(cmd)
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'ArrowUp') {
    e.preventDefault()
    if (!history.value.length) return
    historyIndex.value =
      historyIndex.value < 0 ? history.value.length - 1 : Math.max(0, historyIndex.value - 1)
    input.value = history.value[historyIndex.value] ?? ''
  } else if (e.key === 'ArrowDown') {
    e.preventDefault()
    if (historyIndex.value < 0) return
    historyIndex.value += 1
    if (historyIndex.value >= history.value.length) {
      historyIndex.value = -1
      input.value = ''
    } else {
      input.value = history.value[historyIndex.value] ?? ''
    }
  } else if (e.key === 'Tab') {
    e.preventDefault()
    const match = complete(input.value)
    if (match) input.value = match
  } else if (e.key === 'l' && e.ctrlKey) {
    e.preventDefault()
    clear()
  } else if (e.key === 'c' && e.ctrlKey) {
    e.preventDefault()
    skip()
    input.value = ''
  }
}

function onShellClick(e: MouseEvent) {
  const target = e.target as HTMLElement
  if (target.closest('a, button')) return
  if (!booted.value) {
    bootEl.value?.skip()
    return
  }
  if (isTyping.value) skip()
  focusInput()
}

defineExpose({ run })
</script>

<template>
  <TerminalWindow>
    <div
      ref="scrollEl"
      class="term-scroll h-[clamp(360px,58vh,620px)] cursor-text overflow-y-auto px-4 py-4 text-[12.5px] leading-relaxed sm:px-6 sm:text-sm"
      @click="onShellClick"
    >
      <TerminalBoot v-if="!booted" ref="bootEl" @done="onBootDone" />

      <div v-if="booted" class="space-y-0.5">
        <TerminalLine v-for="line in visibleLines" :key="line.id" :segs="line.segs" />
      </div>

      <!-- live prompt -->
      <form v-if="booted" class="mt-1 flex items-start gap-2" @submit.prevent="submit">
        <label :for="'term-input'" class="shrink-0 select-none text-go-cyan">{{ prompt }}</label>
        <div class="relative flex-1">
          <input
            id="term-input"
            ref="inputEl"
            v-model="input"
            type="text"
            autocomplete="off"
            autocapitalize="off"
            autocorrect="off"
            spellcheck="false"
            aria-label="Terminal command input"
            class="w-full bg-transparent text-term-text caret-transparent outline-none placeholder:text-term-dim"
            :placeholder="isTyping ? '' : 'whoami'"
            @keydown="onKeydown"
          />
          <span
            class="pointer-events-none absolute top-0 select-none"
            :style="{ left: `${input.length}ch` }"
            aria-hidden="true"
          >
            <span class="caret" :class="{ 'caret-blink': !isTyping }" />
          </span>
        </div>
        <button type="submit" class="sr-only">Run command</button>
      </form>

      <p v-else class="mt-3 text-xs text-term-dim">
        booting… <span class="text-go-cyan/70">(click to skip)</span>
      </p>
    </div>

    <footer
      class="flex flex-col gap-3 border-t border-term-border bg-term-surface/60 px-4 py-3 sm:px-6"
    >
      <CommandChips :commands="chips" :disabled="!booted" @run="run" />
      <p class="text-[11px] text-term-dim">
        ↑/↓ history · Tab completes · Ctrl+L clears · and there is one command that is not in
        <span class="text-go-cyan/80">help</span>
      </p>
    </footer>
  </TerminalWindow>
</template>
