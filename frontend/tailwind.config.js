/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Figtree',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          'JetBrains Mono',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      colors: {
        canvas: '#FFFFFF',
        surface: '#FFFFFF',
        sidebar: '#F4F7F5',
        subtle: '#F7FAF7',
        'subtle-hover': '#EEF4EF',
        hairline: '#E3EAE5',
        ink: '#0F1F16',
        'ink-muted': '#42584B',
        'ink-subtle': '#5B7063',
        forest: {
          50: '#F0FDF4',
          100: '#E8F5EC',
          200: '#C6E7D0',
          500: '#16A34A',
          600: '#15803D',
          700: '#166534',
          800: '#14532D',
          900: '#0F3D22',
        },
      },
      boxShadow: {
        float: '0 4px 20px -2px rgba(15, 35, 22, 0.06), 0 1px 3px rgba(15, 35, 22, 0.04)',
        'float-sm': '0 2px 10px -2px rgba(15, 35, 22, 0.05), 0 1px 2px rgba(15, 35, 22, 0.03)',
      },
    },
  },
  plugins: [],
};
