import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        vault: {
          bg: 'var(--vault-bg)',
          surface: 'var(--vault-surface)',
          card: 'var(--vault-card)',
          border: 'var(--vault-border)',
          shell: 'var(--vault-shell)',
          muted: 'var(--vault-muted)',
          accent: '#dc2626',
          'accent-hover': '#b91c1c',
          emerald: '#10b981',
          amber: '#f59e0b',
          rose: '#ef4444',
        },
      },
    },
  },
  plugins: [],
};

export default config;
