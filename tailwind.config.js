/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#F6F1E7', paper: '#FCFAF5', sage: { 100: '#E6EBDF', 300: '#B3C1A3', 500: '#8A9A7B', 700: '#5E7052', 900: '#2F3A2C' },
        terra: { 100: '#F5DDD2', 500: '#C4694A', 700: '#9C4A30' }
      },
      fontFamily: {
        display: ['"Iowan Old Style"', '"Palatino Linotype"', 'Palatino', 'Georgia', 'serif'],
        sans: ['ui-rounded', '"Segoe UI"', 'system-ui', '-apple-system', 'Roboto', 'sans-serif']
      }
    }
  },
  plugins: []
}
