<script setup lang="ts">
import {
  education,
  experience,
  profile,
  projects,
  references,
  skills,
  socials,
} from '~/data/cv'

defineEmits<{ hire: []; terminal: [] }>()
</script>

<template>
  <div class="print-plain mx-auto w-full max-w-4xl px-4 pb-24 pt-10 font-sans sm:px-6">
    <!-- header -->
    <header class="border-b border-term-border pb-8">
      <p class="font-mono text-xs uppercase tracking-[0.2em] text-go-cyan">
        {{ profile.role }} · {{ profile.yearsExperience }} years
      </p>
      <h1 class="mt-3 text-4xl font-bold tracking-tight text-white sm:text-5xl">
        {{ profile.name }}
      </h1>
      <p class="mt-4 max-w-2xl text-base leading-relaxed text-term-text">
        {{ profile.headline }}
      </p>
      <p class="mt-2 font-mono text-xs text-term-muted">
        {{ profile.location }} · {{ profile.availability }}
      </p>

      <ul class="mt-6 flex flex-wrap gap-x-5 gap-y-2 font-mono text-sm">
        <li v-for="s in socials" :key="s.key">
          <a
            :href="s.href"
            class="text-go-cyan underline decoration-go-cyan/30 transition hover:decoration-go-cyan"
            target="_blank"
            rel="noopener noreferrer"
          >
            {{ s.label }}
          </a>
          <span class="text-term-dim"> {{ s.value }}</span>
        </li>
      </ul>
    </header>

    <!-- summary -->
    <section class="mt-10">
      <h2 class="font-mono text-sm uppercase tracking-[0.18em] text-go-cyan">Summary</h2>
      <p class="mt-3 max-w-3xl leading-relaxed text-term-text">{{ profile.summary }}</p>
    </section>

    <!-- skills -->
    <section class="mt-10">
      <h2 class="font-mono text-sm uppercase tracking-[0.18em] text-go-cyan">Skills</h2>
      <dl class="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <div v-for="group in skills" :key="group.field">
          <dt class="font-mono text-xs text-accent-purple">{{ group.field }}</dt>
          <dd class="mt-1.5 flex flex-wrap gap-1.5">
            <span
              v-for="v in group.values"
              :key="v"
              class="rounded border border-term-border bg-term-surface/60 px-2 py-0.5 font-mono text-xs text-term-text"
            >
              {{ v }}
            </span>
          </dd>
        </div>
      </dl>
    </section>

    <!-- experience -->
    <section class="mt-12">
      <h2 class="font-mono text-sm uppercase tracking-[0.18em] text-go-cyan">Experience</h2>
      <ol class="mt-5 space-y-9 border-l border-term-border pl-6">
        <li v-for="job in experience" :key="job.company + job.period" class="relative">
          <span
            class="absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-term-bg bg-go-cyan"
          />
          <div class="flex flex-wrap items-baseline gap-x-3">
            <h3 class="text-lg font-semibold text-white">{{ job.role }}</h3>
            <p class="font-mono text-sm text-go-cyan">{{ job.company }}</p>
          </div>
          <p class="mt-1 font-mono text-xs text-term-muted">{{ job.period }} · {{ job.location }}</p>
          <ul class="mt-3 space-y-2">
            <li
              v-for="h in job.highlights"
              :key="h"
              class="flex gap-2 leading-relaxed text-term-text"
            >
              <span class="mt-[2px] shrink-0 font-mono text-accent-green">+</span>
              <span>{{ h }}</span>
            </li>
          </ul>
          <p class="mt-3 flex flex-wrap gap-1.5">
            <span
              v-for="s in job.stack"
              :key="s"
              class="rounded bg-go-cyan/10 px-2 py-0.5 font-mono text-[11px] text-go-light"
            >
              {{ s }}
            </span>
          </p>
        </li>
      </ol>
    </section>

    <!-- projects -->
    <section class="mt-12">
      <h2 class="font-mono text-sm uppercase tracking-[0.18em] text-go-cyan">Projects</h2>
      <div class="mt-5 grid gap-4 sm:grid-cols-2">
        <article
          v-for="p in projects"
          :key="p.name"
          class="rounded-lg border border-term-border bg-term-panel/70 p-5 transition hover:border-go-cyan/50"
        >
          <div class="flex items-baseline justify-between gap-3">
            <h3 class="font-mono text-base font-bold text-white">{{ p.name }}</h3>
            <span v-if="p.metric" class="font-mono text-[11px] text-term-dim">{{ p.metric }}</span>
          </div>
          <p class="mt-1 text-sm text-go-light">{{ p.tagline }}</p>
          <p class="mt-3 text-sm leading-relaxed text-term-text">{{ p.description }}</p>
          <p class="mt-3 flex flex-wrap gap-1.5">
            <span
              v-for="s in p.stack"
              :key="s"
              class="rounded bg-term-surface px-2 py-0.5 font-mono text-[11px] text-term-muted"
            >
              {{ s }}
            </span>
          </p>
          <a
            v-if="p.repo || p.url"
            :href="p.repo || p.url"
            target="_blank"
            rel="noopener noreferrer"
            class="mt-4 inline-block font-mono text-xs text-go-cyan underline decoration-go-cyan/30 hover:decoration-go-cyan"
          >
            view source →
          </a>
        </article>
      </div>
    </section>

    <!-- education -->
    <section class="mt-12 grid gap-10 sm:grid-cols-2">
      <div>
        <h2 class="font-mono text-sm uppercase tracking-[0.18em] text-go-cyan">Education</h2>
        <div v-for="e in education" :key="e.school" class="mt-4">
          <h3 class="font-semibold text-white">{{ e.degree }}</h3>
          <p class="font-mono text-xs text-term-muted">{{ e.school }} · {{ e.period }}</p>
          <p v-if="e.note" class="mt-1 text-sm text-term-text">{{ e.note }}</p>
        </div>
      </div>
      <div v-if="references.length">
        <h2 class="font-mono text-sm uppercase tracking-[0.18em] text-go-cyan">References</h2>
        <ul class="mt-4 space-y-3">
          <li v-for="r in references" :key="r.name">
            <p class="font-semibold text-white">{{ r.name }}</p>
            <p class="font-mono text-xs text-term-muted">{{ r.title }}</p>
          </li>
        </ul>
        <p class="mt-3 font-mono text-[11px] text-term-dim">Contact details on request.</p>
      </div>
    </section>

    <!-- cta -->
    <section
      class="no-print mt-14 rounded-xl border border-go-cyan/30 bg-go-cyan/5 p-6 text-center sm:p-8"
    >
      <h2 class="text-xl font-bold text-white">Hiring a Go engineer?</h2>
      <p class="mx-auto mt-2 max-w-md text-sm text-term-text">
        {{ profile.availability }}. Send the role over and I will reply within a couple of days.
      </p>
      <div class="mt-5 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          class="rounded-md bg-go-cyan px-5 py-2.5 font-mono text-sm font-bold text-term-bg transition hover:bg-go-light"
          @click="$emit('hire')"
        >
          sudo hire rajdeep
        </button>
        <button
          type="button"
          class="rounded-md border border-term-border px-5 py-2.5 font-mono text-sm text-term-muted transition hover:border-go-cyan/60 hover:text-go-cyan"
          @click="$emit('terminal')"
        >
          back to terminal
        </button>
      </div>
    </section>

    <footer class="mt-12 text-center font-mono text-[11px] text-term-dim">
      built with Nuxt 3 · content lives in
      <span class="text-term-muted">data/cv.ts</span>
    </footer>
  </div>
</template>
