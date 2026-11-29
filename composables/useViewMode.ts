import { watch } from 'vue'

export type ViewMode = 'terminal' | 'gui'

const STORAGE_KEY = 'rdsarkar:view-mode'

/** Shared terminal/GUI switch, persisted per visitor. */
export function useViewMode() {
  const mode = useState<ViewMode>('view-mode', () => 'terminal')

  const set = (next: ViewMode) => {
    mode.value = next
  }
  const toggle = () => set(mode.value === 'terminal' ? 'gui' : 'terminal')

  if (import.meta.client) {
    onMounted(() => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY)
        if (stored === 'gui' || stored === 'terminal') mode.value = stored
      } catch {
        /* private mode: ignore */
      }
      watch(mode, (v) => {
        try {
          localStorage.setItem(STORAGE_KEY, v)
        } catch {
          /* ignore */
        }
      })
    })
  }

  return { mode, set, toggle }
}
