<script setup lang="ts">
import { seo } from '~/data/cv'

const { mode } = useViewMode()

useHead({
  titleTemplate: (title) => title || seo.title,
})
</script>

<template>
  <div class="relative min-h-screen bg-term-bg">
    <NuxtPage />

    <!-- CRT treatment: full strength in terminal mode, dialled back in GUI mode -->
    <div class="crt-glow no-print" />
    <div class="crt-vignette no-print" />
    <template v-if="mode === 'terminal'">
      <div class="crt-scanlines no-print" />
      <div class="crt-flicker no-print" />
    </template>
  </div>
</template>
