import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#0D1117',
        surface: '#161B22',
        raised: '#1C2129',
        inset: '#0A0D12',
        border: '#30363D',
        text: '#E6EDF3',
        muted: '#8B949E',
        primary: '#58A6FF',
        warning: '#D29922',
        danger: '#F85149',
        success: '#3FB950',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        lift: '0 8px 24px rgba(1, 4, 9, 0.55)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        blink: { '0%, 100%': { opacity: '1' }, '50%': { opacity: '0' } },
      },
      animation: {
        'fade-up': 'fade-up 0.25s ease-out both',
        blink: 'blink 1s step-end infinite',
      },
    },
  },
  plugins: [],
}

export default config
