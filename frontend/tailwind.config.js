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
      fontSize: {
        // Typography Design Tokens
        'page-title': ['1.875rem', { lineHeight: '2.25rem', letterSpacing: '-0.02em', fontWeight: '700' }], // 30px
        'page-title-sm': ['1.625rem', { lineHeight: '2rem', letterSpacing: '-0.02em', fontWeight: '700' }], // 26px
        'section-title': ['1.25rem', { lineHeight: '1.75rem', fontWeight: '700' }], // 20px
        'card-title': ['1.0625rem', { lineHeight: '1.5rem', fontWeight: '700' }], // 17px
        'body-base': ['0.875rem', { lineHeight: '1.375rem' }], // 14px
        'body-sm': ['0.8125rem', { lineHeight: '1.25rem' }], // 13px
        'table-head': ['0.78125rem', { lineHeight: '1.125rem', letterSpacing: '0.05em', fontWeight: '700' }], // 12.5px
        'table-cell': ['0.84375rem', { lineHeight: '1.25rem' }], // 13.5px
        'caption': ['0.75rem', { lineHeight: '1.125rem' }], // 12px
        'badge': ['0.71875rem', { lineHeight: '1rem', fontWeight: '600' }], // 11.5px
        // Scaled Aliases for existing micro classes (preventing illegible 8-10px rendering)
        '2xs': ['0.78125rem', { lineHeight: '1.125rem' }], // 12.5px
        '3xs': ['0.75rem', { lineHeight: '1.05rem' }], // 12px
        '4xs': ['0.71875rem', { lineHeight: '1rem' }], // 11.5px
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
