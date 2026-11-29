<script setup lang="ts">
const props = withDefaults(defineProps<{ title?: string; subtitle?: string }>(), {
  title: 'rajdeep@cv: ~/go/src/rajdeep',
  subtitle: ':8080',
})
</script>

<template>
  <div
    class="overflow-hidden rounded-xl border border-term-border bg-term-panel/90 shadow-2xl shadow-black/60 ring-1 ring-go-cyan/10 backdrop-blur"
  >
    <header
      class="flex items-center gap-2 border-b border-term-border bg-term-surface/80 px-3 py-2 sm:px-4"
    >
      <span class="h-3 w-3 shrink-0 rounded-full bg-accent-red/80" />
      <span class="h-3 w-3 shrink-0 rounded-full bg-accent-yellow/80" />
      <span class="h-3 w-3 shrink-0 rounded-full bg-accent-green/80" />
      <p class="ml-2 truncate text-[11px] text-term-muted sm:text-xs">{{ props.title }}</p>
      <p class="ml-auto hidden shrink-0 text-[11px] text-go-cyan/70 sm:block">{{ props.subtitle }}</p>
    </header>
    <slot />
  </div>
</template>
