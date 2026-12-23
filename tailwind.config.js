/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './*.{ts,tsx}', './components/**/*.{ts,tsx}', './pages/**/*.{ts,tsx}', './hooks/**/*.{ts,tsx}', './contexts/**/*.{ts,tsx}', './utils/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Tokens used by the EasyUI components, mapped to PRINTA's slate and blue (see index.css).
      colors: {
        ink: { DEFAULT: '#0a1024', 2: '#111a33', 3: '#1b2647', line: 'rgba(148, 163, 255, 0.14)' },
        paper: '#f6f7fb',
        background: 'var(--bg)',
        surface: { DEFAULT: 'var(--surface)', hover: 'var(--surface-hover)', raised: 'var(--surface-raised)' },
        border: { DEFAULT: 'var(--border)', hover: 'var(--border-hover)', subtle: 'var(--border-subtle)' },
        text: { primary: 'var(--text-primary)', secondary: 'var(--text-secondary)', muted: 'var(--text-muted)', subtle: 'var(--text-subtle)' },
        accent: { DEFAULT: 'var(--accent)', subtle: 'var(--accent-subtle)', glow: 'var(--accent-glow)', blue: 'var(--indicator-active)' },
      },
      fontFamily: {
        sans: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      // One easing curve for the whole app.
      transitionTimingFunction: { DEFAULT: 'cubic-bezier(0.2, 0, 0, 1)', out: 'cubic-bezier(0.2, 0, 0, 1)' },
      transitionDuration: { DEFAULT: '150ms' },
      keyframes: {
        enter: { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'none' } },
        'sheet-in': { from: { opacity: '0', transform: 'translateY(-8px) rotate(-1deg)' }, to: { opacity: '1', transform: 'none' } },
      },
      animation: {
        enter: 'enter 320ms cubic-bezier(0.2, 0, 0, 1) both',
        'sheet-in': 'sheet-in 280ms cubic-bezier(0.2, 0, 0, 1) both',
      },
    },
  },
  plugins: [],
};
