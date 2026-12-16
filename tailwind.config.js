/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Fredoka"', '"Nunito"', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        studio: {
          bg: 'var(--bg-studio)',
          panel: 'var(--bg-panel)',
          elevated: 'var(--bg-panel-elevated)',
          border: 'var(--border-subtle)',
        },
        stage: {
          sidewalk: 'var(--stage-sidewalk)',
          curb: 'var(--stage-curb)',
          asphalt: 'var(--stage-asphalt)',
          cell: 'var(--stage-cell-empty)',
          dock: 'var(--dock-bg)',
        },
      },
    },
  },
  plugins: [],
};
