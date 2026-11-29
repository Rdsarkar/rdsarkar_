<script setup lang="ts">
const props = defineProps<{ commands: string[]; disabled?: boolean }>()
const emit = defineEmits<{ run: [cmd: string] }>()
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <span class="mr-1 hidden text-xs text-term-dim sm:inline">try:</span>
    <button
      v-for="cmd in props.commands"
      :key="cmd"
      type="button"
      :disabled="props.disabled"
      class="group rounded-full border border-term-border bg-term-surface/70 px-3 py-1.5 text-xs text-term-muted transition hover:border-go-cyan/60 hover:bg-go-cyan/10 hover:text-go-cyan focus:outline-none focus-visible:ring-2 focus-visible:ring-go-cyan/60 disabled:cursor-not-allowed disabled:opacity-40"
      @click="emit('run', cmd)"
    >
      <span class="text-go-cyan/60 group-hover:text-go-cyan">$</span>
      {{ cmd }}
    </button>
  </div>
</template>
