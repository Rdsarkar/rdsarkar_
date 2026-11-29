<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{ count?: number }>(), { count: 110 })

const colors = ['#00ADD8', '#5DC9E2', '#3fb950', '#d29922', '#bc8cff', '#f778ba', '#ffffff']

/** Deterministic-ish random spread, generated once per mount. */
const pieces = computed(() =>
  Array.from({ length: props.count }, (_, i) => {
    const r = (n: number) => Math.random() * n
    return {
      id: i,
      left: `${r(100)}%`,
      bg: colors[i % colors.length],
      dx: `${r(220) - 110}px`,
      rot: `${r(1080) - 360}deg`,
      duration: `${2.2 + r(2)}s`,
      delay: `${r(1.1)}s`,
      width: `${6 + r(6)}px`,
      height: `${10 + r(8)}px`,
      radius: i % 5 === 0 ? '50%' : '1px',
    }
  }),
)
</script>

<template>
  <div class="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden="true">
    <span
      v-for="p in pieces"
      :key="p.id"
      class="confetti-piece"
      :style="{
        left: p.left,
        background: p.bg,
        width: p.width,
        height: p.height,
        borderRadius: p.radius,
        animationDuration: p.duration,
        animationDelay: p.delay,
        '--dx': p.dx,
        '--rot': p.rot,
      }"
    />
  </div>
</template>
