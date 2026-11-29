<script setup lang="ts">
import type { Segment, Tone } from '~/types/terminal'

const props = defineProps<{ segs: Segment[] }>()

const toneClass: Record<Tone, string> = {
  default: 'text-term-text',
  cmd: 'text-term-text',
  dim: 'text-term-muted',
  ok: 'text-accent-green',
  warn: 'text-accent-yellow',
  err: 'text-accent-red',
  accent: 'text-go-cyan',
  bold: 'text-white font-bold',
  keyword: 'text-accent-pink',
  type: 'text-go-light',
  field: 'text-accent-purple',
  string: 'text-accent-green',
  comment: 'text-term-dim italic',
  link: 'text-go-cyan underline decoration-go-cyan/40 hover:decoration-go-cyan',
}

const cls = (seg: Segment) => toneClass[seg.tone ?? 'default']
</script>

<template>
  <p class="whitespace-pre-wrap break-words leading-relaxed">
    <template v-for="(seg, i) in props.segs" :key="i">
      <a
        v-if="seg.href"
        :href="seg.href"
        target="_blank"
        rel="noopener noreferrer"
        :class="cls(seg)"
        >{{ seg.t }}</a
      >
      <span v-else :class="cls(seg)">{{ seg.t }}</span>
    </template>
    <span v-if="!props.segs.length">&nbsp;</span>
  </p>
</template>
