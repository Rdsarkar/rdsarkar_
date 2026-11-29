/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './components/**/*.{vue,js,ts}',
    './layouts/**/*.vue',
    './pages/**/*.vue',
    './composables/**/*.ts',
    './data/**/*.ts',
    './app.vue',
  ],
  theme: {
    extend: {
      colors: {
        term: {
          bg: '#0d1117',
          panel: '#0f141b',
          surface: '#161b22',
          border: '#21262d',
          text: '#c9d1d9',
          muted: '#8b949e',
          dim: '#6e7681',
        },
        go: {
          cyan: '#00ADD8',
          light: '#5DC9E2',
          dark: '#007d9c',
        },
        accent: {
          green: '#3fb950',
          yellow: '#d29922',
          red: '#f85149',
          purple: '#bc8cff',
          pink: '#f778ba',
        },
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(0,173,216,0.35), 0 0 32px -8px rgba(0,173,216,0.45)',
      },
      animation: {
        blink: 'blink 1.05s step-end infinite',
        'fade-up': 'fadeUp 0.45s ease both',
        flicker: 'flicker 6s infinite',
      },
      keyframes: {
        blink: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0' } },
        fadeUp: { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'none' } },
        flicker: {
          '0%,100%': { opacity: '0.035' },
          '48%': { opacity: '0.045' },
          '52%': { opacity: '0.02' },
        },
      },
    },
  },
  plugins: [],
}
