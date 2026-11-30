# CONVENTIONS.md

Conventions observed in the existing code. Follow them; do not introduce a
second style alongside.

## Naming

| Thing | Convention | Examples |
| --- | --- | --- |
| Components | `PascalCase.vue`, prefixed by area | `TerminalShell.vue`, `TerminalBoot.vue`, `GuiCv.vue` |
| Composables | `camelCase.ts`, `use` prefix | `useCommands.ts`, `useTypewriter.ts`, `useViewMode.ts` |
| Types / interfaces | `PascalCase`, no `I` prefix | `Segment`, `CommandSpec`, `SkillGroup` |
| Type-only unions | `PascalCase` | `Tone`, `ViewMode`, `LineInput` |
| Data exports | `camelCase` plural nouns | `skills`, `experience`, `projects`, `socials`, `bootSequence` |
| Functions | `camelCase` verbs | `resolve`, `complete`, `scrollToBottom`, `focusInput` |
| Command implementations | bare name, `Cmd` suffix only on collision with an import | `whoami`, `skillsCmd`, `experienceCmd`, `lsCmd` |
| Events | lowercase, single word | `gui`, `hire`, `close`, `toggle`, `run`, `done` |
| Storage keys | namespaced with a colon | `rdsarkar:view-mode` |
| Env vars | `NUXT_` + SCREAMING_SNAKE, matching a `runtimeConfig` key | `NUXT_CONTACT_WEBHOOK_URL` ↔ `contactWebhookUrl` |
| Tailwind palette | two-level, `group-shade` | `term-bg`, `go-cyan`, `accent-green` |

## Coding style

Verified across every source file:

- **No semicolons.** Single quotes. Two-space indent. Trailing commas in
  multi-line literals.
- **TypeScript everywhere.** `<script setup lang="ts">` in every component.
- **`<script setup>` only.** No Options API, no `defineComponent`.
- **Explicit Vue imports** even though Nuxt auto-imports them:
  `import { computed, ref, watch } from 'vue'`. Nuxt-specific composables
  (`useState`, `useHead`, `onMounted` in `useViewMode.ts`) are used unimported.
  Keep both habits as they are.
- **Typed `defineProps` / `defineEmits` with generics**, never the object form:
  ```ts
  const props = defineProps<{ segs: Segment[] }>()
  const emit = defineEmits<{ gui: []; hire: [] }>()
  const props = withDefaults(defineProps<{ count?: number }>(), { count: 110 })
  ```
- **`props.x` in templates** where a `props` const exists
  (`TerminalLine.vue`, `CommandChips.vue`, `ModeToggle.vue`); destructuring
  props is avoided.
- **`import type`** for type-only imports.
- **`as const`** on object literals that are pure data (`profile`).
- **Section banner comments** in longer files, aligned right to ~80 columns:
  ```ts
  /* ------------------------------------------------------------------ skills */
  ```
- **JSDoc on anything non-obvious** — composable options, exported types,
  the webhook behaviour. One-line `/** … */`, written as prose.
- **Short arrow helpers** for formatting: `pad`, `blank`, `kw`, `ty`, `fld`,
  `str`, `dim`, `cmt`, `acc`, `ok` in `useCommands.ts`. Reuse these rather than
  writing `{ t: '…', tone: 'dim' }` inline.
- **No `any`.** Caught errors are typed `unknown` and narrowed:
  `e instanceof Error ? e.message : 'Request failed'`.
- **`satisfies`** where a literal needs checking without widening:
  `] satisfies PrintInput[]`.

## Component structure

Every component follows the same order:

1. `<script setup lang="ts">`
   1. imports (Vue, then types, then `~/data/cv`)
   2. `defineEmits` / `defineProps`
   3. state (`ref`, `useState`)
   4. `computed`
   5. functions
   6. `watch`, lifecycle hooks
   7. `defineExpose` last
2. `<template>` — a single root element, HTML comments marking sections
   (`<!-- top bar -->`, `<!-- TERMINAL MODE -->`).
3. No `<style>` blocks anywhere. Styling is Tailwind utilities plus the shared
   `assets/css/main.css`.

Components are small and single-purpose; the largest, `GuiCv.vue`, is layout
only. If a component starts holding logic, move the logic to a composable.

## File organization

- `data/` holds content only — no behaviour. Everything renderable lives in
  `data/cv.ts`; it is the single source of truth and is documented as such in
  its own header comment.
- `types/` holds shared types only. Types used by one file stay in that file
  (`HireBody` in `hire.post.ts`, `TypewriterOptions` in `useTypewriter.ts`).
- `composables/` holds logic reused by more than one component, or logic worth
  isolating from a template.
- `components/` is flat — no subdirectories. Names carry the grouping.
- `server/api/<name>.<method>.ts` is the Nitro convention for method-scoped
  routes; keep it.

## Reusable patterns

**Adding a command.** One object in the `registry` array in
`composables/useCommands.ts`:

```ts
{ name: 'uptime', description: 'how long I have been at this', run: () => ({
  lines: [[{ t: '4 years, still enjoying it', tone: 'accent' }]],
}) }
```

`hidden: true` keeps it out of `help` and tab completion; add the name to the
`chips` array to give it a button. `aliases: ['…']` adds alternative names.

**Building output.** Return `LineInput[]`: a `string` for plain text, a
`Segment[]` for styled text, `blank()` for an empty line. Use the tone helpers.
Column alignment uses `pad(value, width)` with the width computed from the data,
e.g. `Math.max(...skills.map((s) => s.field.length)) + 2`.

**Per-line timing.** Return a `LineSpec` (`{ segs, gapMs?, instant? }`) instead
of a bare line when a specific pause or an instant reveal is needed — that is
how `bootSequence` delays are applied in `TerminalBoot.vue`.

**Side effects.** Never mutate app state from a command. Return
`effect: 'clear' | 'gui' | 'hire' | 'noop'` and let `TerminalShell` act.

**Links.** `Segment.href` turns a run of text into an anchor;
`TerminalLine.vue` always adds `target="_blank" rel="noopener noreferrer"`.
Do not hand-write anchors into terminal output.

## State management conventions

- **Cross-component state** → `useState(key, init)`. One instance exists:
  `useViewMode()`. Prefer adding to an existing composable over introducing a
  store.
- **Component state** → `ref`. `shallowRef` where the value is a replaced array
  rather than a mutated one (`queue`, `current` in `useTypewriter.ts`).
- **Arrays are replaced, not mutated**, when they feed reactive rendering:
  `done.value = [...done.value, line]`. (`history` in `TerminalShell.vue`
  deliberately uses `push` — it does not drive a template.)
- **Derived values** → `computed`, never a manually synced `ref`.
- **Persistence** → guarded `localStorage` inside `onMounted`, behind
  `import.meta.client`, with `try/catch` on both read and write because private
  browsing throws.
- **No store library**, no Pinia, no Vuex. Do not add one for this app's size.

## Error handling conventions

- **Server**: validate, then `throw createError({ statusCode, statusMessage })`.
  `422` is used for a failed validation. No stack traces or internal detail are
  returned to the client.
- **Client fetch**: `try/catch` around `$fetch`, a four-state machine
  (`'idle' | 'sending' | 'sent' | 'error'`), and a usable fallback on failure —
  `HireModal.vue` surfaces a `mailto:` link rather than a dead end.
- **Unknown command**: not an exception. `resolve()` returns an `err`-toned line
  plus a hint pointing at `help`.
- **Browser APIs that can throw** (`localStorage`) are wrapped in `try/catch`
  with a comment explaining the case being swallowed.
- **Never swallow silently without a comment.** Existing `catch` blocks all
  carry one (`/* private mode: ignore */`).

## Accessibility and motion

These are existing commitments; preserve them.

- `prefers-reduced-motion: reduce` disables the flicker, halves the scanline
  opacity, collapses all animation/transition durations
  (`assets/css/main.css`), and makes the typewriter reveal lines instantly
  (`useTypewriter.ts`).
- The terminal input carries `aria-label`, and the submit button is `sr-only`.
- `HireModal.vue` is `role="dialog" aria-modal="true" aria-labelledby`, traps
  Tab, closes on Escape, and focuses the first field on mount.
- `ModeToggle.vue` carries `aria-pressed`.
- Decorative layers are `aria-hidden="true"` and `pointer-events-none`.
- Focus states use `focus-visible:ring-2 focus-visible:ring-go-cyan/60`, never
  a bare `outline-none`.
- `components/SeoContent.vue` keeps the CV in the DOM for screen readers.
- `.no-print` hides interactive chrome from print; `.print-plain` forces ink-
  friendly colours.

## Content conventions

- British spelling in prose (`optimised`, `normalisation`, `colouring`).
- Em dashes and `·` separators in CV copy; `—` in headings.
- Referees appear by name and title only. Their phone numbers and emails are
  deliberately absent — see the comment above `references` in `data/cv.ts`.
