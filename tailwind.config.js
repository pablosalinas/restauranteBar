/** @type {import('tailwindcss').Config} */
const morningGlow = {
  50: '#FFF8F1',
  100: '#FFE8D4',
  200: '#FFD0A8',
  300: '#FDBA7C',
  400: '#F8BC7E',
  500: '#F6AE65', // Morning Glow corporativo
  600: '#E5913D',
  700: '#C47124',
  800: '#9A541C',
  900: '#783F16',
  950: '#431F07',
};

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: morningGlow,
        orange: morningGlow,
      },
    },
  },
  plugins: [],
};
