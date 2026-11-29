<script setup lang="ts">
import { computed, ref } from 'vue'
import { profile, seo, skills, socials } from '~/data/cv'

const { mode, set, toggle } = useViewMode()

const showHire = ref(false)
const confettiKey = ref(0)
const showConfetti = ref(false)
const shell = ref<{ run: (cmd: string) => void } | null>(null)

function celebrate() {
  confettiKey.value += 1
  showConfetti.value = true
  showHire.value = true
  window.setTimeout(() => {
    showConfetti.value = false
  }, 5200)
}

function onGui() {
  set('gui')
}

/* ------------------------------------------------------------------- SEO */

const jsonLd = computed(() =>
  JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: profile.name,
    jobTitle: profile.role,
    description: seo.description,
    url: seo.url,
    knowsAbout: skills.flatMap((s) => s.values),
    sameAs: socials
      .filter((s) => s.href.startsWith('http'))
      .map((s) => s.href),
  }),
)

useHead({
  title: seo.title,
  meta: [
    { name: 'description', content: seo.description },
    { name: 'theme-color', content: '#0d1117' },
    { name: 'author', content: profile.name },
    { property: 'og:type', content: 'profile' },
    { property: 'og:title', content: seo.title },
    { property: 'og:description', content: seo.description },
    { property: 'og:url', content: seo.url },
    { property: 'og:image', content: seo.image },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: seo.title },
    { name: 'twitter:description', content: seo.description },
    { name: 'twitter:image', content: seo.image },
  ],
  link: [{ rel: 'canonical', href: seo.url }],
  script: [{ type: 'application/ld+json', innerHTML: jsonLd.value }],
})
</script>

<template>
  <main class="relative z-10 min-h-screen">
    <div class="grid-bg pointer-events-none absolute inset-x-0 top-0 h-[520px]" aria-hidden="true" />

    <!-- top bar -->
    <div
      class="relative z-20 mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-5 sm:px-6"
    >
      <p class="font-mono text-xs text-term-muted">
        <span class="text-go-cyan">go</span> run rajdeep.go
      </p>
      <ModeToggle :mode="mode" class="no-print" @toggle="toggle" />
    </div>

    <!-- TERMINAL MODE -->
    <section v-if="mode === 'terminal'" class="relative z-10 mx-auto w-full max-w-5xl px-4 pb-20 sm:px-6">
      <header class="mb-6 max-w-2xl">
        <h1 class="text-2xl font-bold tracking-tight text-white sm:text-4xl">
          {{ profile.name }}
          <span class="text-go-cyan text-glow">.go</span>
        </h1>
        <p class="mt-2 font-mono text-sm text-term-muted">
          {{ profile.role }} · {{ profile.yearsExperience }} years ·
          <span class="text-go-light">REST APIs</span> &amp;
          <span class="text-go-light">PostgreSQL</span>
        </p>
      </header>

      <TerminalShell ref="shell" @gui="onGui" @hire="celebrate" />

      <!-- Full CV in the server HTML for crawlers and screen readers. -->
      <SeoContent />

      <p class="mt-6 text-center font-mono text-xs text-term-dim">
        Not a terminal person?
        <button
          type="button"
          class="text-go-cyan underline decoration-go-cyan/40 transition hover:decoration-go-cyan"
          @click="set('gui')"
        >
          read the plain CV instead
        </button>
      </p>
    </section>

    <!-- GUI MODE -->
    <section v-else class="relative z-10">
      <GuiCv @hire="celebrate" @terminal="set('terminal')" />
    </section>

    <ConfettiBurst v-if="showConfetti" :key="confettiKey" />
    <HireModal v-if="showHire" @close="showHire = false" />
  </main>
</template>
