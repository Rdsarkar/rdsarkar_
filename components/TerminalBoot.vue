<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { bootSequence } from '~/data/cv'
import type { LineSpec, Segment } from '~/types/terminal'

const emit = defineEmits<{ done: [] }>()

const { visibleLines, isTyping, print, skip } = useTypewriter({ charsPerTick: 6, tickMs: 14, lineGapMs: 70 })

const toLine = (entry: (typeof bootSequence)[number]): LineSpec => {
  const tone = entry.tone
  let segs: Segment[]
  if (tone === 'cmd') {
    segs = [
      { t: '$ ', tone: 'accent' },
      { t: entry.text.replace(/^\$\s*/, ''), tone: 'bold' },
    ]
  } else if (tone === 'accent') {
    segs = [
      { t: '▶ ', tone: 'accent' },
      { t: entry.text, tone: 'accent' },
    ]
  } else if (tone === 'ok') {
    segs = [{ t: entry.text, tone: 'ok' }]
  } else {
    segs = [{ t: entry.text, tone: tone === 'warn' ? 'warn' : 'dim' }]
  }
  return { segs, gapMs: entry.delay }
}

onMounted(() => {
  print(bootSequence.map(toLine))
})

watch(isTyping, (now, before) => {
  if (before && !now) emit('done')
})

defineExpose({ skip })
</script>

<template>
  <div class="space-y-0.5 text-[12.5px] sm:text-sm">
    <TerminalLine v-for="line in visibleLines" :key="line.id" :segs="line.segs" />
  </div>
</template>
