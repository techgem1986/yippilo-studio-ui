/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'hsl(var(--bg) / <alpha-value>)',
        panel: 'hsl(var(--panel) / <alpha-value>)',
        panel2: 'hsl(var(--panel-2) / <alpha-value>)',
        line: 'hsl(var(--line) / <alpha-value>)',
        fg: 'hsl(var(--fg) / <alpha-value>)',
        muted: 'hsl(var(--muted) / <alpha-value>)',
        primary: 'hsl(var(--primary) / <alpha-value>)',
        'primary-strong': 'hsl(var(--primary-strong) / <alpha-value>)',
        violet: 'hsl(var(--violet) / <alpha-value>)',
        'violet-strong': 'hsl(var(--violet-strong) / <alpha-value>)',
        'violet-text': 'hsl(var(--violet-text) / <alpha-value>)',
        success: 'hsl(var(--success) / <alpha-value>)',
        warning: 'hsl(var(--warning) / <alpha-value>)',
        danger: 'hsl(var(--danger) / <alpha-value>)',
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.125rem',
      },
      boxShadow: {
        panel: '0 1px 0 0 hsl(var(--line) / 1) inset, 0 18px 40px -24px rgb(0 0 0 / 0.65)',
        pop: '0 24px 60px -20px rgb(0 0 0 / 0.75)',
      },
      keyframes: {
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        slideUp: {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        fadeIn: 'fadeIn 140ms ease-out',
        slideUp: 'slideUp 180ms ease-out',
      },
    },
  },
  plugins: [],
};
