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
          bg: '#23272e',
          surface: '#2b303a',
          card: '#323844',
          border: '#454c59',
          shell: '#d9dde2',
          muted: '#8f95a1',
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
