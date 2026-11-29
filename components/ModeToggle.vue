<script setup lang="ts">
const props = defineProps<{ mode: 'terminal' | 'gui' }>()
const emit = defineEmits<{ toggle: [] }>()

const label = () =>
  props.mode === 'terminal' ? 'Switch to GUI mode' : 'Switch to terminal mode'
</script>

<template>
  <button
    type="button"
    :aria-pressed="props.mode === 'gui'"
    class="group flex items-center gap-2 rounded-full border border-term-border bg-term-surface/80 px-4 py-2 font-mono text-xs text-term-muted backdrop-blur transition hover:border-go-cyan/60 hover:text-go-cyan focus:outline-none focus-visible:ring-2 focus-visible:ring-go-cyan/60"
    @click="emit('toggle')"
  >
    <span
      class="relative inline-flex h-4 w-8 shrink-0 items-center rounded-full border border-term-border bg-term-bg transition group-hover:border-go-cyan/50"
    >
      <span
        class="absolute h-2.5 w-2.5 rounded-full bg-go-cyan transition-all"
        :class="props.mode === 'gui' ? 'left-[18px]' : 'left-[3px]'"
      />
    </span>
    {{ label() }}
  </button>
</template>
