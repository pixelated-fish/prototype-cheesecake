/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#FFF8EE',
        sand: '#F7EAD9',
        crust: '#EAD3B4',
        brown: '#3D2A1C',
        cocoa: '#7A5A40',
        amber: {
          DEFAULT: '#E4A03C',
          dark: '#BE7A1B',
          soft: '#FBEBCF',
        },
        leaf: '#4C7A4F',
      },
      fontFamily: {
        sans: ['Manrope', 'system-ui', 'sans-serif'],
        display: ['"DM Sans"', 'Manrope', 'sans-serif'],
      },
      boxShadow: {
        card: '0 12px 30px -18px rgba(61, 42, 28, 0.35)',
        lift: '0 22px 45px -24px rgba(61, 42, 28, 0.45)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-up': {
          '0%': { transform: 'translateY(100%)' },
          '100%': { transform: 'translateY(0)' },
        },
        pop: {
          '0%': { opacity: '0', transform: 'scale(0.96)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.4s ease-out both',
        'slide-up': 'slide-up 0.28s ease-out both',
        pop: 'pop 0.2s ease-out both',
      },
    },
  },
  plugins: [],
}
