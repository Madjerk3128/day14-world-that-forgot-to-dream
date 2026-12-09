/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        letter: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif']
      },
      colors: {
        void: '#03050C',
        obsidian: '#060913',
        starlight: '#F7F4EC',
        celestial: '#F3C969',
        astral: '#5FE4E8',
        biolume: '#49E69B',
        copper: '#E89268',
        nebula: '#A78BFA'
      }
    }
  },
  plugins: []
};
