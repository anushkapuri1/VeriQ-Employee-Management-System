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
        // Light Theme: Mint & Deep Petrol Teal (matches reference Image 1)
        brand: {
          bg: '#EDF7F6',             // Soft Mint / Seafoam main canvas background
          sidebar: '#0F3D48',        // Deep Petrol Teal sidebar
          'sidebar-hover': '#144B57',
          'sidebar-active': '#196373',
          'sidebar-text': '#C5E4EB',
          card: '#FFFFFF',           // Crisp White cards
          primary: '#0E747F',        // Primary Deep Teal
          teal: '#138A83',           // Teal brand accent
          cyan: '#22D3EE',           // Vibrant Cyan highlight indicator
          'mint-light': '#C8F2EC',   // Mint Pastel Metric Card 1
          'aqua-card': '#56CDC1',    // Aqua Vibrant Metric Card 2
          'mint-pale': '#D5F7F2',    // Soft Pale Mint Metric Card 3
          'teal-card': '#42BEB0',    // Vibrant Teal Metric Card 4
          'deep-card': '#164E63',    // Dark Teal Analytics Chart Card (Image 1)
          text: '#0F2D37',           // Deep Slate/Teal body text
          'text-secondary': '#4A6E78', // Slate-Teal muted text
          accent: '#22D3EE',         // Electric Cyan accent
          border: '#D3ECE8',         // Subtle Mint/Slate border
        },
        // Dark Theme: Midnight Slate & Electric Cyan (matches reference Image 2)
        brandDark: {
          bg: '#0B132B',             // Deep Midnight Slate
          sidebar: '#070F1E',        // Midnight Sidebar
          card: '#111D33',           // Executive Dark Card
          cardSecondary: '#16243E',  // Card sub-surface
          primary: '#22D3EE',        // Glowing Cyan
          teal: '#2DD4BF',           // Emerald / Teal Glow
          text: '#F1F5F9',           // Crisp Light text
          'text-secondary': '#8DA4C4', // Muted slate text
          accent: '#22D3EE',
          border: '#1E2E4A',         // Dark card border
        },
        // Mapped Palette: Replaces legacy plum with deep petrol teal and lime with vibrant cyan
        plum: {
          50: '#EFF7F6',
          100: '#D5ECE9',
          700: '#144B57',
          800: '#11434F',
          900: '#0F3D48',
          950: '#0A2930',
          DEFAULT: '#0F3D48',
        },
        lime: {
          50: '#ECFEFF',
          hover: '#06B6D4',
          400: '#22D3EE',
          DEFAULT: '#22D3EE',
          light: '#A5F3FC',
          dark: '#0E747F',
        },
        sand: {
          DEFAULT: '#EDF7F6',
          muted: '#4A6E78',
        },
        charcoal: {
          50: '#F8FAFA',
          100: '#EFF6F5',
          200: '#DDEFEA',
          400: '#7E9EA7',
          600: '#3D5E67',
          700: '#144B57',
          800: '#111D33',
          900: '#0F2D37',
          950: '#0B132B',
          DEFAULT: '#0F2D37',
        },
        ivory: {
          DEFAULT: '#F8FAF9',
          50: '#FFFFFF',
          100: '#F4FAF9',
          200: '#EDF7F6',
        },
        muted: {
          light: '#7A9BA4',
          DEFAULT: '#4A6E78',
          dark: '#30515B',
        },
        'canvas-border': {
          DEFAULT: '#D3ECE8',
          dark: '#1E2E4A',
        },
        teal: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          200: '#99F6E4',
          300: '#5EEAD4',
          400: '#2DD4BF',
          500: '#14B8A6',
          600: '#0D9488',
          700: '#0F766E',
          800: '#115E59',
          900: '#134E4A',
          DEFAULT: '#14B8A6',
          dark: '#0F3D48',
          light: '#E6F8F5',
        },
        coral: {
          DEFAULT: '#EF4444',
          light: '#FEE2E2',
          dark: '#B91C1C',
        },
        lavender: {
          DEFAULT: '#38BDF8',
          light: '#E0F2FE',
          dark: '#0284C7',
        },
        // Semantic Indicators
        status: {
          success: '#10B981',
          warning: '#F59E0B',
          error: '#EF4444',
          info: '#22D3EE',
        }
      },
      fontFamily: {
        heading: ['Plus Jakarta Sans', 'Inter', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15, 61, 72, 0.04), 0 1px 2px -1px rgba(15, 61, 72, 0.04)',
        'card-hover': '0 12px 24px -4px rgba(15, 61, 72, 0.12), 0 4px 6px -4px rgba(15, 61, 72, 0.05)',
        'teal-glow': '0 0 25px rgba(34, 211, 238, 0.28)',
        'lime-glow': '0 0 25px rgba(34, 211, 238, 0.35)',
        'plum-glow': '0 0 25px rgba(15, 61, 72, 0.35)',
        'sidebar': '4px 0 24px 0 rgba(15, 61, 72, 0.08)',
      }
    },
  },
  plugins: [],
}
