import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F3F4F6',
        surface: '#FFFFFF',
        ink: '#161B26',
        muted: '#4D5563',
        faint: '#646C7B',
        line: '#D5D9E0',
        accent: {
          DEFAULT: '#1F5F5B',
          hover: '#174A47',
          soft: '#E3EFEC',
        },
        success: {
          DEFAULT: '#15803D',
          soft: '#E8F5EC',
        },
        heat: {
          low: '#F3D27A',
          mid: '#EFA44A',
          high: '#E3672F',
          max: '#C2361F',
        },
      },
      fontSize: {
        // Slightly larger small sizes so secondary text stays readable.
        xs: ['0.8125rem', { lineHeight: '1.25rem' }],
        sm: ['0.9375rem', { lineHeight: '1.5rem' }],
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        panel: '0 1px 2px rgba(22, 27, 38, 0.06)',
      },
    },
  },
  plugins: [],
};

export default config;
