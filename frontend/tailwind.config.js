/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // VeriQ Brand Identity
        plum: {
          950: '#150A1C',
          900: '#24152F', // Primary Deep Plum
          800: '#321D42',
          700: '#432758',
          600: '#583474',
          500: '#714494',
        },
        lime: {
          DEFAULT: '#D7FF64', // Electric Lime
          hover: '#C8F748',
          light: '#E6FF99',
          dark: '#A6CF26',
        },
        ivory: {
          DEFAULT: '#F8F5ED', // Warm Ivory canvas
          50: '#FDFCF9',
          100: '#F8F5ED',
          200: '#EEE8D8',
          300: '#E2D8C0',
          dark: '#1C1920', // dark mode equivalent
        },
        coral: {
          DEFAULT: '#FF735C', // Vivid Coral
          light: '#FFA090',
          dark: '#E8523A',
        },
        lavender: {
          DEFAULT: '#B9A3FF', // Lavender
          light: '#D7CBFF',
          dark: '#9374F5',
        },
        teal: {
          DEFAULT: '#58D6C5', // Teal
          light: '#8DE4D8',
          dark: '#30B5A3',
        },
        charcoal: {
          DEFAULT: '#29272D', // Charcoal text
          900: '#161418',
          800: '#211F24',
          700: '#29272D',
          600: '#423F48',
        },
        muted: {
          DEFAULT: '#817C85', // Muted Grey
          light: '#A6A1AB',
          dark: '#5E5A63',
        }
      },
      fontFamily: {
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      boxShadow: {
        'card': '0 1px 3px 0 rgba(36, 21, 47, 0.05), 0 1px 2px -1px rgba(36, 21, 47, 0.05)',
        'card-hover': '0 8px 16px -4px rgba(36, 21, 47, 0.08), 0 4px 6px -2px rgba(36, 21, 47, 0.04)',
        'lime-glow': '0 0 18px rgba(215, 255, 100, 0.35)',
        'plum-glow': '0 8px 24px rgba(36, 21, 47, 0.25)',
      }
    },
  },
  plugins: [],
}
