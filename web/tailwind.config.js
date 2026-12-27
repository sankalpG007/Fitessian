/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#0B1210',
          900: '#0F1715',
          800: '#15211E',
          700: '#1D2D29',
          600: '#273C36',
        },
        accent: {
          emerald: '#10B981',
          lime: '#84CC16',
          amber: '#F59E0B',
          sky: '#38BDF8',
          rose: '#FB7185',
        },
      },
      keyframes: {
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in-up': 'fadeInUp 0.28s ease-out both',
      },
    },
  },
  plugins: [],
};
