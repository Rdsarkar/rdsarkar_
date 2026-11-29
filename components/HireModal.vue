<script setup lang="ts">
import { computed, nextTick, onMounted, onBeforeUnmount, ref } from 'vue'
import { profile, socials } from '~/data/cv'

const emit = defineEmits<{ close: [] }>()

const form = ref({ name: '', email: '', company: '', message: '' })
const state = ref<'idle' | 'sending' | 'sent' | 'error'>('idle')
const error = ref('')
const nameInput = ref<HTMLInputElement | null>(null)
const dialog = ref<HTMLElement | null>(null)

const email = computed(() => socials.find((s) => s.key === 'email')?.value ?? '')

const mailto = computed(() => {
  const subject = encodeURIComponent(`Role for ${profile.name}`)
  const body = encodeURIComponent(
    [
      `Name: ${form.value.name}`,
      `Company: ${form.value.company}`,
      `Email: ${form.value.email}`,
      '',
      form.value.message,
    ].join('\n'),
  )
  return `mailto:${email.value}?subject=${subject}&body=${body}`
})

const valid = computed(
  () =>
    form.value.name.trim().length > 1 &&
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.value.email.trim()) &&
    form.value.message.trim().length > 4,
)

async function submit() {
  if (!valid.value || state.value === 'sending') return
  state.value = 'sending'
  error.value = ''
  try {
    await $fetch('/api/hire', { method: 'POST', body: form.value })
    state.value = 'sent'
  } catch (e: unknown) {
    state.value = 'error'
    error.value = e instanceof Error ? e.message : 'Request failed'
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
  if (e.key === 'Tab' && dialog.value) {
    const focusable = dialog.value.querySelectorAll<HTMLElement>(
      'button, input, textarea, a[href]',
    )
    if (!focusable.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    } else if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    }
  }
}

onMounted(async () => {
  document.addEventListener('keydown', onKeydown)
  await nextTick()
  nameInput.value?.focus()
})
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="fixed inset-0 z-[70] flex items-end justify-center p-4 sm:items-center">
    <div class="absolute inset-0 bg-black/70 backdrop-blur-sm" @click="emit('close')" />

    <div
      ref="dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hire-title"
      class="relative w-full max-w-lg animate-fade-up overflow-hidden rounded-xl border border-go-cyan/30 bg-term-panel shadow-glow"
    >
      <header class="flex items-center gap-2 border-b border-term-border bg-term-surface/80 px-4 py-3">
        <span class="h-3 w-3 rounded-full bg-accent-red/80" />
        <span class="h-3 w-3 rounded-full bg-accent-yellow/80" />
        <span class="h-3 w-3 rounded-full bg-accent-green/80" />
        <h2 id="hire-title" class="ml-2 text-xs text-term-muted">
          POST /api/v1/offers <span class="text-go-cyan">— sudo hire rajdeep</span>
        </h2>
        <button
          type="button"
          class="ml-auto rounded px-2 text-term-muted transition hover:text-accent-red focus:outline-none focus-visible:ring-2 focus-visible:ring-go-cyan/60"
          aria-label="Close"
          @click="emit('close')"
        >
          ✕
        </button>
      </header>

      <div v-if="state === 'sent'" class="space-y-3 p-6 text-sm">
        <p class="text-accent-green">201 Created</p>
        <p class="text-term-text">
          Thanks{{ form.name ? `, ${form.name.split(' ')[0]}` : '' }}. Your message is in the queue.
        </p>
        <p class="text-xs text-term-muted">
          Prefer email? <a :href="`mailto:${email}`" class="text-go-cyan underline">{{ email }}</a>
        </p>
        <button
          type="button"
          class="mt-2 rounded-md border border-term-border px-3 py-2 text-xs text-term-muted transition hover:border-go-cyan/60 hover:text-go-cyan"
          @click="emit('close')"
        >
          back to the terminal
        </button>
      </div>

      <form v-else class="space-y-4 p-5 text-sm" @submit.prevent="submit">
        <p class="text-xs text-term-muted">
          {{ profile.availability }}. Tell me about the role and I will reply within a couple of days.
        </p>

        <div class="grid gap-4 sm:grid-cols-2">
          <label class="block">
            <span class="mb-1 block text-xs text-accent-purple">name <span class="text-accent-red">*</span></span>
            <input
              ref="nameInput"
              v-model="form.name"
              type="text"
              required
              autocomplete="name"
              class="w-full rounded-md border border-term-border bg-term-bg px-3 py-2 text-term-text outline-none transition focus:border-go-cyan/70 focus:ring-2 focus:ring-go-cyan/20"
            />
          </label>
          <label class="block">
            <span class="mb-1 block text-xs text-accent-purple">company</span>
            <input
              v-model="form.company"
              type="text"
              autocomplete="organization"
              class="w-full rounded-md border border-term-border bg-term-bg px-3 py-2 text-term-text outline-none transition focus:border-go-cyan/70 focus:ring-2 focus:ring-go-cyan/20"
            />
          </label>
        </div>

        <label class="block">
          <span class="mb-1 block text-xs text-accent-purple">email <span class="text-accent-red">*</span></span>
          <input
            v-model="form.email"
            type="email"
            required
            autocomplete="email"
            class="w-full rounded-md border border-term-border bg-term-bg px-3 py-2 text-term-text outline-none transition focus:border-go-cyan/70 focus:ring-2 focus:ring-go-cyan/20"
          />
        </label>

        <label class="block">
          <span class="mb-1 block text-xs text-accent-purple">message <span class="text-accent-red">*</span></span>
          <textarea
            v-model="form.message"
            rows="4"
            required
            class="w-full resize-y rounded-md border border-term-border bg-term-bg px-3 py-2 text-term-text outline-none transition focus:border-go-cyan/70 focus:ring-2 focus:ring-go-cyan/20"
          />
        </label>

        <p v-if="state === 'error'" class="text-xs text-accent-red">
          {{ error || 'Could not send.' }} Use
          <a :href="mailto" class="underline">email instead</a>.
        </p>

        <div class="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            :disabled="!valid || state === 'sending'"
            class="rounded-md bg-go-cyan px-4 py-2 font-bold text-term-bg transition hover:bg-go-light focus:outline-none focus-visible:ring-2 focus-visible:ring-go-cyan/60 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {{ state === 'sending' ? 'sending…' : 'send →' }}
          </button>
          <a :href="mailto" class="text-xs text-term-muted underline transition hover:text-go-cyan">
            or open your mail client
          </a>
        </div>
      </form>
    </div>
  </div>
</template>
